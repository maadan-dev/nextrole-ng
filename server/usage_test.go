package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

func TestUsageHandler_GET(t *testing.T) {
	tests := []struct {
		name           string
		query          string
		supabaseStatus int
		supabaseBody   string
		closeServer    bool
		wantStatus     int
		wantRecord     *UsageRecord
	}{
		{
			name:       "rejects missing user_id",
			query:      "",
			wantStatus: http.StatusBadRequest,
		},
		{
			name:           "returns default record for new user",
			query:          "?user_id=new-user-1",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `[]`,
			wantStatus:     http.StatusOK,
			wantRecord: &UsageRecord{
				UserID:             "new-user-1",
				UsageCount:         0,
				UsageLimit:         2,
				UnlockedByFeedback: false,
			},
		},
		{
			name:           "returns existing user record with credits and feedback",
			query:          "?user_id=existing-user",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `[{"user_id":"existing-user","usage_count":2,"usage_limit":3,"unlocked_by_feedback":true,"feedback":"Very helpful","name":"Ada Obi"}]`,
			wantStatus:     http.StatusOK,
			wantRecord: &UsageRecord{
				UserID:             "existing-user",
				UsageCount:         2,
				UsageLimit:         3,
				UnlockedByFeedback: true,
				Feedback:           "Very helpful",
				Name:               "Ada Obi",
			},
		},
		{
			name:           "defaults usage_limit to 2 when missing or zero in Supabase record",
			query:          "?user_id=legacy-user",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `[{"user_id":"legacy-user","usage_count":1,"usage_limit":0}]`,
			wantStatus:     http.StatusOK,
			wantRecord: &UsageRecord{
				UserID:             "legacy-user",
				UsageCount:         1,
				UsageLimit:         2,
				UnlockedByFeedback: false,
			},
		},
		{
			name:           "falls back to default record when Supabase returns malformed JSON with 200",
			query:          "?user_id=malformed-user",
			supabaseStatus: http.StatusOK,
			supabaseBody:   `{not-an-array`,
			wantStatus:     http.StatusOK,
			wantRecord: &UsageRecord{
				UserID:             "malformed-user",
				UsageCount:         0,
				UsageLimit:         2,
				UnlockedByFeedback: false,
			},
		},
		{
			name:           "returns 500 on Supabase 500 error",
			query:          "?user_id=err-user",
			supabaseStatus: http.StatusInternalServerError,
			supabaseBody:   `{"message":"db failure"}`,
			wantStatus:     http.StatusInternalServerError,
		},
		{
			name:        "returns 500 when Supabase is unreachable",
			query:       "?user_id=net-err-user",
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

			req := httptest.NewRequest(http.MethodGet, "/usage"+tc.query, nil)
			rec := httptest.NewRecorder()
			app.usageHandler(rec, req)

			if rec.Code != tc.wantStatus {
				t.Fatalf("status = %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if tc.wantRecord != nil {
				var got UsageRecord
				if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
					t.Fatalf("failed to decode UsageRecord: %v", err)
				}
				if got != *tc.wantRecord {
					t.Errorf("UsageRecord = %+v, want %+v", got, *tc.wantRecord)
				}
			}
		})
	}
}

func TestUsageHandler_POST(t *testing.T) {
	t.Run("rejects unsupported methods, invalid JSON, and missing user_id", func(t *testing.T) {
		app := &App{}
		t.Setenv("ALLOWED_ORIGIN", "*")

		recMethod := httptest.NewRecorder()
		app.usageHandler(recMethod, httptest.NewRequest(http.MethodDelete, "/usage", nil))
		if recMethod.Code != http.StatusMethodNotAllowed {
			t.Errorf("DELETE status = %d, want 405", recMethod.Code)
		}

		recBadJSON := httptest.NewRecorder()
		app.usageHandler(recBadJSON, httptest.NewRequest(http.MethodPost, "/usage", strings.NewReader("{bad")))
		if recBadJSON.Code != http.StatusBadRequest {
			t.Errorf("bad JSON status = %d, want 400", recBadJSON.Code)
		}

		recMissingUID := httptest.NewRecorder()
		app.usageHandler(recMissingUID, httptest.NewRequest(http.MethodPost, "/usage", strings.NewReader(`{"action":"increment"}`)))
		if recMissingUID.Code != http.StatusBadRequest {
			t.Errorf("missing user_id status = %d, want 400", recMissingUID.Code)
		}
	})

	t.Run("increments usage_count for new and existing users while preserving default limit 2", func(t *testing.T) {
		var mu sync.Mutex
		var upserted UsageRecord

		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			if r.Method == http.MethodGet {
				_, _ = w.Write([]byte(`[{"user_id":"u1","usage_count":1,"usage_limit":0,"name":"Chidi","last_score":82}]`))
				return
			}
			if r.Method == http.MethodPost {
				mu.Lock()
				_ = json.NewDecoder(r.Body).Decode(&upserted)
				mu.Unlock()
				w.WriteHeader(http.StatusCreated)
				return
			}
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("SUPABASE_SERVICE_KEY", "test-service-key")

		app := &App{}
		body := strings.NewReader(`{"user_id":"u1","action":"increment"}`)
		rec := httptest.NewRecorder()
		app.usageHandler(rec, httptest.NewRequest(http.MethodPost, "/usage", body))

		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"status":"success"`) {
			t.Fatalf("unexpected response: status=%d body=%s", rec.Code, rec.Body.String())
		}
		if upserted.UsageCount != 2 || upserted.UsageLimit != 2 || upserted.Name != "Chidi" {
			t.Errorf("unexpected upserted record: %+v", upserted)
		}
		if upserted.LastScore == nil || *upserted.LastScore != 82 {
			t.Errorf("expected preserved LastScore=82, got %v", upserted.LastScore)
		}
	})

	t.Run("feedback grants +1 credit only once and concatenates subsequent feedback", func(t *testing.T) {
		var mu sync.Mutex
		current := UsageRecord{
			UserID:             "fb-user",
			UsageCount:         2,
			UsageLimit:         2,
			UnlockedByFeedback: false,
		}

		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			mu.Lock()
			defer mu.Unlock()
			if r.Method == http.MethodGet {
				_ = json.NewEncoder(w).Encode([]UsageRecord{current})
				return
			}
			if r.Method == http.MethodPost {
				_ = json.NewDecoder(r.Body).Decode(&current)
				w.WriteHeader(http.StatusCreated)
				return
			}
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		app := &App{}

		// First feedback submission -> unlocks +1 limit (2 -> 3) without incrementing usage_count.
		rec1 := httptest.NewRecorder()
		app.usageHandler(rec1, httptest.NewRequest(http.MethodPost, "/usage",
			strings.NewReader(`{"user_id":"fb-user","action":"feedback","feedback_text":"Love the APR bullets"}`)))
		if rec1.Code != http.StatusOK {
			t.Fatalf("first feedback status = %d, want 200", rec1.Code)
		}
		if current.UsageLimit != 3 || !current.UnlockedByFeedback || current.UsageCount != 2 || current.Feedback != "Love the APR bullets" {
			t.Fatalf("after 1st feedback: %+v", current)
		}

		// Second feedback submission -> does NOT grant another credit, appends with separator.
		rec2 := httptest.NewRecorder()
		app.usageHandler(rec2, httptest.NewRequest(http.MethodPost, "/usage",
			strings.NewReader(`{"user_id":"fb-user","action":"feedback","feedback_text":"Add DOCX export too"}`)))
		if rec2.Code != http.StatusOK {
			t.Fatalf("second feedback status = %d, want 200", rec2.Code)
		}
		if current.UsageLimit != 3 {
			t.Errorf("UsageLimit after 2nd feedback = %d, want 3 (credit should only be granted once)", current.UsageLimit)
		}
		wantFeedback := "Love the APR bullets\n---\nAdd DOCX export too"
		if current.Feedback != wantFeedback {
			t.Errorf("Feedback = %q, want %q", current.Feedback, wantFeedback)
		}
	})

	t.Run("returns 500 when Supabase upsert fails", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method == http.MethodGet {
				_, _ = w.Write([]byte(`[]`))
				return
			}
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"error":"write failed"}`))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		app := &App{}

		rec := httptest.NewRecorder()
		app.usageHandler(rec, httptest.NewRequest(http.MethodPost, "/usage",
			strings.NewReader(`{"user_id":"u-fail","action":"increment"}`)))
		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})
}

func TestWaitlistHandler(t *testing.T) {
	t.Run("rejects non-POST, invalid JSON, and empty email", func(t *testing.T) {
		app := &App{}
		t.Setenv("ALLOWED_ORIGIN", "*")

		recGet := httptest.NewRecorder()
		app.waitlistHandler(recGet, httptest.NewRequest(http.MethodGet, "/waitlist", nil))
		if recGet.Code != http.StatusMethodNotAllowed {
			t.Errorf("GET status = %d, want 405", recGet.Code)
		}

		recBad := httptest.NewRecorder()
		app.waitlistHandler(recBad, httptest.NewRequest(http.MethodPost, "/waitlist", strings.NewReader("{invalid")))
		if recBad.Code != http.StatusBadRequest {
			t.Errorf("invalid JSON status = %d, want 400", recBad.Code)
		}

		recEmpty := httptest.NewRecorder()
		app.waitlistHandler(recEmpty, httptest.NewRequest(http.MethodPost, "/waitlist", strings.NewReader(`{"email":""}`)))
		if recEmpty.Code != http.StatusBadRequest {
			t.Errorf("empty email status = %d, want 400", recEmpty.Code)
		}
	})

	t.Run("defaults source to landing and succeeds on valid submission", func(t *testing.T) {
		var saved map[string]string
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_ = json.NewDecoder(r.Body).Decode(&saved)
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		app := &App{}

		rec := httptest.NewRecorder()
		app.waitlistHandler(rec, httptest.NewRequest(http.MethodPost, "/waitlist",
			bytes.NewBufferString(`{"email":"ada@example.com"}`)))

		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"status":"ok"`) {
			t.Fatalf("unexpected response: status=%d body=%s", rec.Code, rec.Body.String())
		}
		if saved["email"] != "ada@example.com" || saved["source"] != "landing" {
			t.Errorf("saved payload = %+v, want email=ada@example.com source=landing", saved)
		}
	})

	t.Run("returns 200 ok even when Supabase returns 409 duplicate conflict", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusConflict)
			_, _ = w.Write([]byte(`{"code":"23505","message":"duplicate key"}`))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		app := &App{}

		rec := httptest.NewRecorder()
		app.waitlistHandler(rec, httptest.NewRequest(http.MethodPost, "/waitlist",
			bytes.NewBufferString(`{"email":"dup@example.com","source":"usage_limit"}`)))

		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"status":"ok"`) {
			t.Fatalf("expected 200 ok on duplicate conflict, got status=%d body=%s", rec.Code, rec.Body.String())
		}
	})

	t.Run("returns 500 when Supabase is unreachable", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
		closedURL := srv.URL
		srv.Close()

		t.Setenv("SUPABASE_URL", closedURL)
		t.Setenv("SUPABASE_KEY", "test-key")
		app := &App{}

		rec := httptest.NewRecorder()
		app.waitlistHandler(rec, httptest.NewRequest(http.MethodPost, "/waitlist",
			bytes.NewBufferString(`{"email":"net@example.com"}`)))

		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})
}
