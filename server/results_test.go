package main

import (
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func clearSaveRateLimiter() {
	saveRateLimiterMu.Lock()
	saveRateLimiter.Range(func(key, _ any) bool {
		saveRateLimiter.Delete(key)
		return true
	})
	saveRateLimiterMu.Unlock()
}

func TestSaveResultsHandler_Validation(t *testing.T) {
	t.Cleanup(clearSaveRateLimiter)

	tests := []struct {
		name       string
		method     string
		body       string
		wantStatus int
		wantSubstr string
	}{
		{
			name:       "rejects non-POST method",
			method:     http.MethodGet,
			wantStatus: http.StatusMethodNotAllowed,
		},
		{
			name:       "rejects malformed JSON body",
			method:     http.MethodPost,
			body:       `{invalid`,
			wantStatus: http.StatusBadRequest,
			wantSubstr: "Invalid request body",
		},
		{
			name:       "rejects missing email",
			method:     http.MethodPost,
			body:       `{"user_id":"u1","analysis_json":{"match_score":80}}`,
			wantStatus: http.StatusBadRequest,
			wantSubstr: "Invalid email address",
		},
		{
			name:       "rejects invalid email format",
			method:     http.MethodPost,
			body:       `{"email":"not-an-email","user_id":"u1","analysis_json":{"match_score":80}}`,
			wantStatus: http.StatusBadRequest,
			wantSubstr: "Invalid email address",
		},
		{
			name:       "rejects missing user_id",
			method:     http.MethodPost,
			body:       `{"email":"ada@example.com","analysis_json":{"match_score":80}}`,
			wantStatus: http.StatusBadRequest,
			wantSubstr: "Missing user_id",
		},
		{
			name:       "rejects missing analysis_json",
			method:     http.MethodPost,
			body:       `{"email":"ada@example.com","user_id":"u1"}`,
			wantStatus: http.StatusBadRequest,
			wantSubstr: "Missing analysis data",
		},
	}

	app := &App{}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("ALLOWED_ORIGIN", "*")
			t.Setenv("RESEND_API_KEY", "")

			req := httptest.NewRequest(tc.method, "/save-results", strings.NewReader(tc.body))
			rec := httptest.NewRecorder()
			app.saveResultsHandler(rec, req)

			if rec.Code != tc.wantStatus {
				t.Errorf("status = %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if tc.wantSubstr != "" && !strings.Contains(rec.Body.String(), tc.wantSubstr) {
				t.Errorf("body = %q, want substring %q", rec.Body.String(), tc.wantSubstr)
			}
		})
	}
}

func TestSaveResultsHandler_PersistenceAndRateLimit(t *testing.T) {
	t.Cleanup(clearSaveRateLimiter)

	t.Run("saves valid result, returns 16-char hex token and URL, and skips email when RESEND_API_KEY is empty", func(t *testing.T) {
		clearSaveRateLimiter()

		var inserted map[string]interface{}
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/rest/v1/saved_results" || r.Method != http.MethodPost {
				t.Errorf("unexpected Supabase request: %s %s", r.Method, r.URL.Path)
			}
			_ = json.NewDecoder(r.Body).Decode(&inserted)
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("FRONTEND_URL", "https://www.nextroleng.tech")
		t.Setenv("RESEND_API_KEY", "")

		app := &App{}
		body := `{"email":"chidi@example.com","user_id":"save-u1","role":"tech","score":85,"analysis_json":{"match_score":85}}`
		rec := httptest.NewRecorder()
		app.saveResultsHandler(rec, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(body)))

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (body: %s)", rec.Code, rec.Body.String())
		}

		var resp map[string]string
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("failed to decode response: %v", err)
		}
		token := resp["token"]
		if len(token) != 16 {
			t.Errorf("token length = %d, want 16 (%q)", len(token), token)
		}
		if _, err := hex.DecodeString(token); err != nil {
			t.Errorf("token %q is not valid hex: %v", token, err)
		}
		wantURL := "https://www.nextroleng.tech/results/" + token
		if resp["url"] != wantURL {
			t.Errorf("url = %q, want %q", resp["url"], wantURL)
		}
		if inserted["token"] != token || inserted["email"] != "chidi@example.com" || inserted["user_id"] != "save-u1" {
			t.Errorf("unexpected Supabase inserted payload: %+v", inserted)
		}
	})

	t.Run("returns 500 when Supabase insert fails", func(t *testing.T) {
		clearSaveRateLimiter()

		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"error":"insert failed"}`))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("RESEND_API_KEY", "")

		app := &App{}
		body := `{"email":"chidi@example.com","user_id":"save-fail","role":"tech","score":80,"analysis_json":{"ok":true}}`
		rec := httptest.NewRecorder()
		app.saveResultsHandler(rec, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(body)))

		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})

	t.Run("enforces 3 saves per hour rate limit and resets after window expires", func(t *testing.T) {
		clearSaveRateLimiter()

		var insertCount atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			insertCount.Add(1)
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("RESEND_API_KEY", "")

		app := &App{}
		payload := `{"email":"rate@example.com","user_id":"rate-user","role":"tech","score":80,"analysis_json":{"ok":true}}`

		// First 3 requests succeed.
		for i := 1; i <= 3; i++ {
			rec := httptest.NewRecorder()
			app.saveResultsHandler(rec, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(payload)))
			if rec.Code != http.StatusOK {
				t.Fatalf("save #%d status = %d, want 200", i, rec.Code)
			}
		}

		// 4th request within the hour is rejected with 429 and does not hit Supabase.
		rec4 := httptest.NewRecorder()
		app.saveResultsHandler(rec4, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(payload)))
		if rec4.Code != http.StatusTooManyRequests {
			t.Fatalf("save #4 status = %d, want 429", rec4.Code)
		}
		if insertCount.Load() != 3 {
			t.Errorf("insertCount = %d, want 3", insertCount.Load())
		}

		// Simulate expired 1-hour window -> counter resets and request succeeds again.
		saveRateLimiter.Store("rate-user", &saveRateEntry{
			count:       3,
			windowStart: time.Now().Add(-2 * time.Hour),
		})
		recReset := httptest.NewRecorder()
		app.saveResultsHandler(recReset, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(payload)))
		if recReset.Code != http.StatusOK {
			t.Fatalf("save after window reset status = %d, want 200", recReset.Code)
		}
		if insertCount.Load() != 4 {
			t.Errorf("insertCount after reset = %d, want 4", insertCount.Load())
		}
	})
}

func TestSaveResultsHandler_ConcurrentRateLimiting(t *testing.T) {
	t.Cleanup(clearSaveRateLimiter)

	t.Run("accepts strictly 3 of 12 concurrent saves for the same user", func(t *testing.T) {
		clearSaveRateLimiter()

		var insertCount atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			insertCount.Add(1)
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("RESEND_API_KEY", "")

		app := &App{}
		payload := `{"email":"burst@example.com","user_id":"burst-user","role":"tech","score":84,"analysis_json":{"ok":true}}`

		const totalReqs = 12
		start := make(chan struct{})
		var wg sync.WaitGroup
		var okCount, limitedCount atomic.Int32

		for i := 0; i < totalReqs; i++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				<-start
				rec := httptest.NewRecorder()
				app.saveResultsHandler(rec, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(payload)))
				switch rec.Code {
				case http.StatusOK:
					okCount.Add(1)
				case http.StatusTooManyRequests:
					limitedCount.Add(1)
				default:
					t.Errorf("unexpected status code: %d (body: %s)", rec.Code, rec.Body.String())
				}
			}()
		}
		close(start)
		wg.Wait()

		if okCount.Load() != 3 {
			t.Errorf("200 OK count = %d, want strictly 3", okCount.Load())
		}
		if limitedCount.Load() != totalReqs-3 {
			t.Errorf("429 count = %d, want %d", limitedCount.Load(), totalReqs-3)
		}
		if insertCount.Load() != 3 {
			t.Errorf("Supabase insertCount = %d, want strictly 3", insertCount.Load())
		}
	})

	t.Run("isolates concurrent rate-limit state across different users", func(t *testing.T) {
		clearSaveRateLimiter()

		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("RESEND_API_KEY", "")

		app := &App{}
		users := []string{"isolated-user-a", "isolated-user-b"}
		start := make(chan struct{})
		var wg sync.WaitGroup
		var okCount atomic.Int32

		for _, uid := range users {
			for i := 0; i < 3; i++ {
				wg.Add(1)
				go func(userID string) {
					defer wg.Done()
					<-start
					body := `{"email":"iso@example.com","user_id":"` + userID + `","role":"tech","score":80,"analysis_json":{"ok":true}}`
					rec := httptest.NewRecorder()
					app.saveResultsHandler(rec, httptest.NewRequest(http.MethodPost, "/save-results", strings.NewReader(body)))
					if rec.Code == http.StatusOK {
						okCount.Add(1)
					} else {
						t.Errorf("user %s save failed with status %d", userID, rec.Code)
					}
				}(uid)
			}
		}
		close(start)
		wg.Wait()

		if okCount.Load() != 6 {
			t.Errorf("expected all 6 saves across 2 distinct users to succeed, got %d", okCount.Load())
		}
	})
}

func TestGetSavedResultsHandler(t *testing.T) {
	tests := []struct {
		name           string
		method         string
		query          string
		supabaseStatus int
		supabaseBody   string
		closeServer    bool
		wantStatus     int
		wantRole       string
		wantScore      int
	}{
		{
			name:       "rejects non-GET method",
			method:     http.MethodPost,
			query:      "?token=0123456789abcdef",
			wantStatus: http.StatusMethodNotAllowed,
		},
		{
			name:       "rejects missing token",
			method:     http.MethodGet,
			query:      "",
			wantStatus: http.StatusBadRequest,
		},
		{
			name:       "rejects token shorter than 16 chars",
			method:     http.MethodGet,
			query:      "?token=short123",
			wantStatus: http.StatusBadRequest,
		},
		{
			name:       "rejects token longer than 16 chars",
			method:     http.MethodGet,
			query:      "?token=0123456789abcdef0",
			wantStatus: http.StatusBadRequest,
		},
		{
			name:           "returns saved result for valid 16-char token",
			method:         http.MethodGet,
			query:          "?token=0123456789abcdef",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `[{"analysis_json":{"match_score":88,"candidate_status":"High Potential"},"role":"tech","score":88,"created_at":"2026-12-01T10:00:00Z"}]`,
			wantStatus:     http.StatusOK,
			wantRole:       "tech",
			wantScore:      88,
		},
		{
			name:           "returns 404 when no record matches token",
			method:         http.MethodGet,
			query:          "?token=fedcba9876543210",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `[]`,
			wantStatus:     http.StatusNotFound,
		},
		{
			name:           "returns 404 when Supabase returns malformed JSON",
			method:         http.MethodGet,
			query:          "?token=fedcba9876543210",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `not-json`,
			wantStatus:     http.StatusNotFound,
		},
		{
			name:        "returns 500 when Supabase is unreachable",
			method:      http.MethodGet,
			query:       "?token=0123456789abcdef",
			closeServer: true,
			wantStatus:  http.StatusInternalServerError,
		},
	}

	app := &App{}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(tc.supabaseStatus)
				_, _ = w.Write([]byte(tc.supabaseBody))
			}))
			sbURL := srv.URL
			if tc.closeServer {
				srv.Close()
			} else {
				defer srv.Close()
			}

			t.Setenv("SUPABASE_URL", sbURL)
			t.Setenv("SUPABASE_KEY", "test-key")
			t.Setenv("ALLOWED_ORIGIN", "*")

			req := httptest.NewRequest(tc.method, "/saved-results"+tc.query, nil)
			rec := httptest.NewRecorder()
			app.getSavedResultsHandler(rec, req)

			if rec.Code != tc.wantStatus {
				t.Fatalf("status = %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if tc.wantStatus == http.StatusOK {
				var resp struct {
					Analysis json.RawMessage `json:"analysis"`
					Role     string          `json:"role"`
					Score    int             `json:"score"`
					SavedAt  string          `json:"saved_at"`
				}
				if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
					t.Fatalf("failed to decode response: %v", err)
				}
				if resp.Role != tc.wantRole || resp.Score != tc.wantScore || resp.SavedAt == "" {
					t.Errorf("unexpected response: %+v", resp)
				}
				if !strings.Contains(string(resp.Analysis), `"match_score":88`) {
					t.Errorf("unexpected analysis payload: %s", string(resp.Analysis))
				}
			}
		})
	}
}
