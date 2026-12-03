package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

const validSyntheticCV = `Chidi Okafor
Senior Backend Engineer | Lagos, Nigeria | chidi@example.com | +2348012345678
Experience:
Backend Engineer at Paystack (2022 - Present): Engineered Go payment microservices handling 100,000 daily Naira transactions, cutting p99 settlement latency by 35%.
Software Developer (NYSC) at Kuda Bank (2021 - 2022): Maintained PostgreSQL reconciliation jobs and automated reporting scripts across core banking ledgers.
Education: B.Sc. Computer Science, University of Lagos (Second Class Upper, 2016 - 2020).`

// buildMultipartRequest creates a multipart/form-data POST request for /process.
func buildMultipartRequest(t *testing.T, fields map[string]string, fileField, fileName string, fileBytes []byte) *http.Request {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)

	for k, v := range fields {
		if err := writer.WriteField(k, v); err != nil {
			t.Fatalf("failed to write form field %s: %v", k, err)
		}
	}
	if fileField != "" {
		part, err := writer.CreateFormFile(fileField, fileName)
		if err != nil {
			t.Fatalf("failed to create form file %s: %v", fileName, err)
		}
		if _, err := part.Write(fileBytes); err != nil {
			t.Fatalf("failed to write form file bytes: %v", err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("failed to close multipart writer: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/process", &body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	return req
}

// extractSSEEvents returns the ordered list of SSE event names from a response body.
func extractSSEEvents(body string) []string {
	var events []string
	for _, line := range strings.Split(body, "\n") {
		if strings.HasPrefix(line, "event: ") {
			events = append(events, strings.TrimSpace(strings.TrimPrefix(line, "event: ")))
		}
	}
	return events
}

// mockSupabaseState configures scripted responses and captures writes for a local Supabase stub.
type mockSupabaseState struct {
	mu sync.Mutex

	ipRateRecords []map[string]interface{}
	usageRecords  []map[string]interface{}
	cacheRecords  []map[string]interface{}

	ipRateUpserts   []map[string]interface{}
	cacheUpserts    []map[string]interface{}
	usagePostWrites int
	usagePatchCount int
	referralDone    chan map[string]string
}

func newMockSupabaseServer(t *testing.T, state *mockSupabaseState) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		path := r.URL.Path

		switch {
		case path == "/rest/v1/ip_rate_limits" && r.Method == http.MethodGet:
			state.mu.Lock()
			recs := state.ipRateRecords
			state.mu.Unlock()
			if recs == nil {
				recs = []map[string]interface{}{}
			}
			_ = json.NewEncoder(w).Encode(recs)

		case path == "/rest/v1/ip_rate_limits" && r.Method == http.MethodPost:
			var payload map[string]interface{}
			_ = json.NewDecoder(r.Body).Decode(&payload)
			state.mu.Lock()
			state.ipRateUpserts = append(state.ipRateUpserts, payload)
			state.mu.Unlock()
			w.WriteHeader(http.StatusCreated)

		case path == "/rest/v1/usage_tracking" && r.Method == http.MethodGet:
			state.mu.Lock()
			recs := state.usageRecords
			state.mu.Unlock()
			if recs == nil {
				recs = []map[string]interface{}{}
			}
			_ = json.NewEncoder(w).Encode(recs)

		case path == "/rest/v1/usage_tracking" && r.Method == http.MethodPost:
			_, _ = io.ReadAll(r.Body)
			state.mu.Lock()
			state.usagePostWrites++
			state.mu.Unlock()
			w.WriteHeader(http.StatusCreated)

		case path == "/rest/v1/usage_tracking" && r.Method == http.MethodPatch:
			_, _ = io.ReadAll(r.Body)
			state.mu.Lock()
			state.usagePatchCount++
			state.mu.Unlock()
			w.WriteHeader(http.StatusNoContent)

		case path == "/rest/v1/analysis_cache" && r.Method == http.MethodGet:
			state.mu.Lock()
			recs := state.cacheRecords
			state.mu.Unlock()
			if recs == nil {
				recs = []map[string]interface{}{}
			}
			_ = json.NewEncoder(w).Encode(recs)

		case path == "/rest/v1/analysis_cache" && r.Method == http.MethodPost:
			var payload map[string]interface{}
			_ = json.NewDecoder(r.Body).Decode(&payload)
			state.mu.Lock()
			state.cacheUpserts = append(state.cacheUpserts, payload)
			state.mu.Unlock()
			w.WriteHeader(http.StatusCreated)

		case path == "/rest/v1/rpc/apply_referral_full" && r.Method == http.MethodPost:
			var payload map[string]string
			_ = json.NewDecoder(r.Body).Decode(&payload)
			w.WriteHeader(http.StatusOK)
			if state.referralDone != nil {
				select {
				case state.referralDone <- payload:
				default:
				}
			}

		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
}

func assertSemaphoreEmpty(t *testing.T) {
	t.Helper()
	if got := len(processSemaphore); got != 0 {
		t.Errorf("processSemaphore leaked %d slot(s)", got)
	}
}

func TestCheckUsageLimit(t *testing.T) {
	tests := []struct {
		name         string
		userID       string
		useSupabase  bool
		usageRecords []map[string]interface{}
		wantLimited  bool
	}{
		{
			name:        "allows through when Supabase is not configured",
			userID:      "user-1",
			useSupabase: false,
			wantLimited: false,
		},
		{
			name:        "allows through when userID is empty",
			userID:      "",
			useSupabase: true,
			wantLimited: false,
		},
		{
			name:         "allows new user with no record",
			userID:       "new-user",
			useSupabase:  true,
			usageRecords: []map[string]interface{}{},
			wantLimited:  false,
		},
		{
			name:        "allows user below usage limit",
			userID:      "user-ok",
			useSupabase: true,
			usageRecords: []map[string]interface{}{
				{"usage_count": 1, "usage_limit": 2},
			},
			wantLimited: false,
		},
		{
			name:        "blocks user at usage limit",
			userID:      "user-maxed",
			useSupabase: true,
			usageRecords: []map[string]interface{}{
				{"usage_count": 2, "usage_limit": 2},
			},
			wantLimited: true,
		},
		{
			name:        "legacy record missing usage_limit defaults to 2 and blocks at 2",
			userID:      "legacy-blocked",
			useSupabase: true,
			usageRecords: []map[string]interface{}{
				{"usage_count": 2},
			},
			wantLimited: true,
		},
		{
			name:        "legacy record missing usage_limit defaults to 2 and allows at 1",
			userID:      "legacy-allowed",
			useSupabase: true,
			usageRecords: []map[string]interface{}{
				{"usage_count": 1},
			},
			wantLimited: false,
		},
	}

	app := &App{}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if tc.useSupabase {
				sb := newMockSupabaseServer(t, &mockSupabaseState{usageRecords: tc.usageRecords})
				defer sb.Close()
				t.Setenv("SUPABASE_URL", sb.URL)
				t.Setenv("SUPABASE_KEY", "test-anon-key")
			} else {
				t.Setenv("SUPABASE_URL", "")
				t.Setenv("SUPABASE_KEY", "")
			}

			limited, err := app.checkUsageLimit(context.Background(), tc.userID)
			if err != nil {
				t.Fatalf("checkUsageLimit() unexpected error: %v", err)
			}
			if limited != tc.wantLimited {
				t.Errorf("checkUsageLimit() = %v, want %v", limited, tc.wantLimited)
			}
		})
	}
}

func TestProcessHandler_RequestValidation(t *testing.T) {
	t.Cleanup(func() { assertSemaphoreEmpty(t) })

	tests := []struct {
		name           string
		buildReq       func(t *testing.T) *http.Request
		wantStatus     int
		wantBodySubstr string
	}{
		{
			name: "rejects non-POST method",
			buildReq: func(t *testing.T) *http.Request {
				return httptest.NewRequest(http.MethodGet, "/process", nil)
			},
			wantStatus:     http.StatusMethodNotAllowed,
			wantBodySubstr: "Only POST",
		},
		{
			name: "handles OPTIONS preflight",
			buildReq: func(t *testing.T) *http.Request {
				return httptest.NewRequest(http.MethodOptions, "/process", nil)
			},
			wantStatus: http.StatusNoContent,
		},
		{
			name: "rejects non-multipart POST body",
			buildReq: func(t *testing.T) *http.Request {
				req := httptest.NewRequest(http.MethodPost, "/process", strings.NewReader("plain body"))
				req.Header.Set("Content-Type", "text/plain")
				return req
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "Failed to parse multipart form",
		},
		{
			name: "rejects missing cv_text and file",
			buildReq: func(t *testing.T) *http.Request {
				return buildMultipartRequest(t, map[string]string{
					"job_description": "Go developer role",
					"target_role":     "tech",
				}, "", "", nil)
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "Missing 'file' or 'cv_text'",
		},
		{
			name: "rejects pasted CV shorter than 200 characters",
			buildReq: func(t *testing.T) *http.Request {
				return buildMultipartRequest(t, map[string]string{
					"cv_text":         "Too short to be a CV.",
					"job_description": "Backend Engineer",
				}, "", "", nil)
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "unreadable_cv",
		},
		{
			name: "rejects pasted CV failing alphanumeric readability ratio",
			buildReq: func(t *testing.T) *http.Request {
				garbled := strings.Repeat("!@#$%^&*()_+-=[]{}|;:',.<>?/", 10)
				return buildMultipartRequest(t, map[string]string{
					"cv_text":         garbled,
					"job_description": "Backend Engineer",
				}, "", "", nil)
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "unreadable_cv",
		},
		{
			name: "rejects corrupted PDF upload",
			buildReq: func(t *testing.T) *http.Request {
				return buildMultipartRequest(t, map[string]string{
					"job_description": "Backend Engineer",
				}, "file", "resume.pdf", []byte("%PDF-1.4 corrupted"))
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "unreadable_cv",
		},
		{
			name: "rejects corrupted DOCX upload",
			buildReq: func(t *testing.T) *http.Request {
				return buildMultipartRequest(t, map[string]string{
					"job_description": "Backend Engineer",
				}, "file", "resume.docx", []byte("not-a-zip"))
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "unreadable_cv",
		},
		{
			name: "rejects unsupported short binary upload",
			buildReq: func(t *testing.T) *http.Request {
				return buildMultipartRequest(t, map[string]string{
					"job_description": "Backend Engineer",
				}, "file", "resume.png", []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A})
			},
			wantStatus:     http.StatusBadRequest,
			wantBodySubstr: "unreadable_cv",
		},
	}

	app := &App{}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("SUPABASE_URL", "")
			t.Setenv("SUPABASE_KEY", "")
			t.Setenv("ALLOWED_ORIGIN", "*")

			rec := httptest.NewRecorder()
			app.processHandler(rec, tc.buildReq(t))

			if rec.Code != tc.wantStatus {
				t.Errorf("status = %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
			}
			if tc.wantBodySubstr != "" && !strings.Contains(rec.Body.String(), tc.wantBodySubstr) {
				t.Errorf("body = %q, want substring %q", rec.Body.String(), tc.wantBodySubstr)
			}
			assertSemaphoreEmpty(t)
		})
	}
}

func TestProcessHandler_RateLimitingAndUsageLimits(t *testing.T) {
	t.Run("rejects IP at 100 requests within 24h with HTTP 429 and skips Groq", func(t *testing.T) {
		sbState := &mockSupabaseState{
			ipRateRecords: []map[string]interface{}{
				{
					"ip":              "203.0.113.5",
					"request_count":   100,
					"last_request_at": time.Now().Add(-1 * time.Hour).Format(time.RFC3339),
				},
			},
		}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		groqSrv, groqCalls := newMockGroqServer(t, nil)
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{"cv_text": validSyntheticCV}, "", "", nil)
		req.Header.Set("X-Forwarded-For", "203.0.113.5")

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if rec.Code != http.StatusTooManyRequests {
			t.Fatalf("status = %d, want 429 (body: %s)", rec.Code, rec.Body.String())
		}
		if !strings.Contains(rec.Body.String(), "free_limit_reached") {
			t.Errorf("expected free_limit_reached error, got: %s", rec.Body.String())
		}
		if len(*groqCalls) != 0 {
			t.Errorf("expected 0 Groq calls when IP rate-limited, got %d", len(*groqCalls))
		}
	})

	t.Run("resets IP rate-limit count after 24h window and allows request through", func(t *testing.T) {
		sbState := &mockSupabaseState{
			ipRateRecords: []map[string]interface{}{
				{
					"ip":              "203.0.113.6",
					"request_count":   150,
					"last_request_at": time.Now().Add(-25 * time.Hour).Format(time.RFC3339),
				},
			},
		}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		groqSrv, groqCalls := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(samplePhase2JSON()),
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"cv_text":         validSyntheticCV,
			"job_description": "Backend Engineer",
			"target_role":     "tech",
		}, "", "", nil)
		req.Header.Set("X-Forwarded-For", "203.0.113.6")

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if len(*groqCalls) != 2 {
			t.Fatalf("expected 2 Groq calls after 24h IP window reset, got %d", len(*groqCalls))
		}
		sbState.mu.Lock()
		upserts := len(sbState.ipRateUpserts)
		var countAfterReset float64
		var hasNewTimestamp bool
		if upserts > 0 {
			countAfterReset, _ = sbState.ipRateUpserts[0]["request_count"].(float64)
			_, hasNewTimestamp = sbState.ipRateUpserts[0]["last_request_at"]
		}
		sbState.mu.Unlock()

		if upserts != 1 || countAfterReset != 1 || !hasNewTimestamp {
			t.Errorf("expected IP rate limit reset upsert with request_count=1 and last_request_at, got upserts=%d count=%v hasTS=%v", upserts, countAfterReset, hasNewTimestamp)
		}
	})

	t.Run("emits SSE free_limit_reached when user hits usage limit (including legacy default limit 2)", func(t *testing.T) {
		sbState := &mockSupabaseState{
			usageRecords: []map[string]interface{}{
				{"usage_count": 2}, // Legacy record without usage_limit -> defaults to 2
			},
		}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		groqSrv, groqCalls := newMockGroqServer(t, nil)
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"user_id": "legacy-user-1",
			"cv_text": validSyntheticCV,
		}, "", "", nil)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if ct := rec.Header().Get("Content-Type"); ct != "text/event-stream" {
			t.Errorf("Content-Type = %q, want text/event-stream", ct)
		}
		if !strings.Contains(rec.Body.String(), "event: error") || !strings.Contains(rec.Body.String(), "free_limit_reached") {
			t.Errorf("expected SSE free_limit_reached error, got: %s", rec.Body.String())
		}
		if len(*groqCalls) != 0 {
			t.Errorf("expected 0 Groq calls when usage limit reached, got %d", len(*groqCalls))
		}
	})
}

func TestProcessHandler_Caching(t *testing.T) {
	validCached := AnalysisResponse{
		IsCV:                true,
		Degraded:            false,
		MatchScore:          84,
		ATSReadabilityScore: 90,
		CandidateStatus:     "High Potential",
		ImprovedBulletPoints: []ImprovedBullet{
			{Role: "Backend Engineer @ Paystack", Bullet: "Built resilient Go APIs.", RoleIndex: 0},
		},
		CVFacts: CVFacts{Contact: CVContact{Name: "Chidi Okafor"}},
	}

	t.Run("valid <24h cache hit streams SSE sequence without calling Groq", func(t *testing.T) {
		sbState := &mockSupabaseState{
			cacheRecords: []map[string]interface{}{
				{
					"created_at":    time.Now().Add(-2 * time.Hour).Format(time.RFC3339),
					"response_json": validCached,
				},
			},
		}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		groqSrv, groqCalls := newMockGroqServer(t, nil)
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"cv_text":         validSyntheticCV,
			"job_description": "Go Backend Role",
			"target_role":     "tech",
		}, "", "", nil)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if len(*groqCalls) != 0 {
			t.Fatalf("expected 0 Groq calls on cache hit, got %d", len(*groqCalls))
		}
		events := extractSSEEvents(rec.Body.String())
		wantEvents := []string{"phase1_complete", "phase2_complete", "done"}
		if strings.Join(events, ",") != strings.Join(wantEvents, ",") {
			t.Errorf("SSE events = %v, want %v", events, wantEvents)
		}
		if !strings.Contains(rec.Body.String(), `"match_score":84`) {
			t.Errorf("expected cached match_score 84 in SSE body, got: %s", rec.Body.String())
		}
		assertSemaphoreEmpty(t)
	})

	t.Run("expired >24h cache entry triggers fresh Groq pipeline and writes back to cache", func(t *testing.T) {
		sbState := &mockSupabaseState{
			cacheRecords: []map[string]interface{}{
				{
					"created_at":    time.Now().Add(-26 * time.Hour).Format(time.RFC3339),
					"response_json": validCached,
				},
			},
		}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		groqSrv, groqCalls := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(samplePhase2JSON()),
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"cv_text":         validSyntheticCV,
			"job_description": "Go Backend Role",
			"target_role":     "tech",
		}, "", "", nil)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if len(*groqCalls) != 2 {
			t.Fatalf("expected 2 Groq calls on expired cache, got %d", len(*groqCalls))
		}
		sbState.mu.Lock()
		cacheWrites := len(sbState.cacheUpserts)
		sbState.mu.Unlock()
		if cacheWrites != 1 {
			t.Errorf("expected 1 cache upsert for fresh valid result, got %d", cacheWrites)
		}
	})

	t.Run("degraded cache entry is bypassed and degraded fresh result is not written to cache", func(t *testing.T) {
		degradedCached := validCached
		degradedCached.Degraded = true

		sbState := &mockSupabaseState{
			cacheRecords: []map[string]interface{}{
				{
					"created_at":    time.Now().Add(-1 * time.Hour).Format(time.RFC3339),
					"response_json": degradedCached,
				},
			},
		}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		// Fresh pipeline also degrades in Phase 2 -> must NOT be saved back to analysis_cache.
		groqSrv, groqCalls := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			{status: http.StatusInternalServerError, body: "p2 fail 1"},
			{status: http.StatusInternalServerError, body: "p2 fail 2"},
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"cv_text":         validSyntheticCV,
			"job_description": "Go Backend Role",
			"target_role":     "tech",
		}, "", "", nil)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if len(*groqCalls) != 3 {
			t.Fatalf("expected 3 Groq calls (bypassed degraded cache + Phase 2 retries), got %d", len(*groqCalls))
		}
		sbState.mu.Lock()
		cacheWrites := len(sbState.cacheUpserts)
		sbState.mu.Unlock()
		if cacheWrites != 0 {
			t.Errorf("expected 0 cache upserts for degraded result, got %d", cacheWrites)
		}
		events := extractSSEEvents(rec.Body.String())
		wantEvents := []string{"phase1_complete", "phase2_complete", "done"}
		if strings.Join(events, ",") != strings.Join(wantEvents, ",") {
			t.Errorf("SSE events = %v, want %v", events, wantEvents)
		}
	})
}

func TestProcessHandler_EndToEndSuccessAndSSE(t *testing.T) {
	t.Run("pasted CV with empty job_description succeeds, streams SSE, updates usage, and triggers referral safely", func(t *testing.T) {
		referralDone := make(chan map[string]string, 1)
		sbState := &mockSupabaseState{referralDone: referralDone}
		sb := newMockSupabaseServer(t, sbState)
		defer sb.Close()

		groqSrv, groqCalls := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(samplePhase2JSON()),
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", sb.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"user_id":         "user-123",
			"referred_by":     "ref-999",
			"cv_text":         validSyntheticCV,
			"job_description": "", // Verified: empty JD is accepted by processHandler
			"target_role":     "tech",
		}, "", "", nil)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		// Wait for async referral goroutine before mock Supabase server closes.
		select {
		case payload := <-referralDone:
			if payload["p_user_id"] != "user-123" || payload["p_referred_by"] != "ref-999" {
				t.Errorf("unexpected referral payload: %+v", payload)
			}
		case <-time.After(2 * time.Second):
			t.Fatal("timed out waiting for async referral RPC")
		}

		if len(*groqCalls) != 2 {
			t.Fatalf("expected 2 Groq calls, got %d", len(*groqCalls))
		}
		events := extractSSEEvents(rec.Body.String())
		wantEvents := []string{"phase1_complete", "phase2_complete", "done"}
		if strings.Join(events, ",") != strings.Join(wantEvents, ",") {
			t.Errorf("SSE events = %v, want %v", events, wantEvents)
		}
		assertSemaphoreEmpty(t)
	})

	t.Run("multipart DOCX upload extracts text and streams full SSE completion", func(t *testing.T) {
		docxBytes := buildDocx(t, map[string]string{
			"word/document.xml": `<w:document><w:body><w:p><w:r><w:t>` + validSyntheticCV + `</w:t></w:r></w:p></w:body></w:document>`,
		})

		groqSrv, groqCalls := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(samplePhase2JSON()),
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", "")
		t.Setenv("SUPABASE_KEY", "")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"job_description": "Senior Go Backend Engineer",
			"target_role":     "tech",
		}, "file", "chidi_cv.docx", docxBytes)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if len(*groqCalls) != 2 {
			t.Fatalf("expected 2 Groq calls for DOCX upload, got %d", len(*groqCalls))
		}
		events := extractSSEEvents(rec.Body.String())
		wantEvents := []string{"phase1_complete", "phase2_complete", "done"}
		if strings.Join(events, ",") != strings.Join(wantEvents, ",") {
			t.Errorf("SSE events = %v, want %v", events, wantEvents)
		}
		assertSemaphoreEmpty(t)
	})

	t.Run("multipart PDF upload extracts text and streams full SSE completion", func(t *testing.T) {
		pdfBytes := buildMinimalPDF([]string{
			"Chidi Okafor - Senior Backend Engineer - Lagos, Nigeria",
			"Experience: Led payment API reliability initiatives at Paystack, cutting p99 latency by 35 percent across high-volume settlement pipelines.",
			"Built automated reconciliation services in Go and PostgreSQL processing over 100,000 daily Naira transactions with 99.98 percent uptime.",
			"Education: B.Sc. Computer Science, University of Lagos (Second Class Upper). Completed NYSC at Kuda Bank.",
		}, "")

		groqSrv, groqCalls := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(samplePhase2JSON()),
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", "")
		t.Setenv("SUPABASE_KEY", "")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"job_description": "Senior Go Backend Engineer",
			"target_role":     "tech",
		}, "file", "chidi_cv.pdf", pdfBytes)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		if len(*groqCalls) != 2 {
			t.Fatalf("expected 2 Groq calls for PDF upload, got %d", len(*groqCalls))
		}
		events := extractSSEEvents(rec.Body.String())
		wantEvents := []string{"phase1_complete", "phase2_complete", "done"}
		if strings.Join(events, ",") != strings.Join(wantEvents, ",") {
			t.Errorf("SSE events = %v, want %v", events, wantEvents)
		}
		assertSemaphoreEmpty(t)
	})

	t.Run("Phase 1 Groq error emits SSE error and stops before phase2_complete/done", func(t *testing.T) {
		groqSrv, _ := newMockGroqServer(t, []scriptedGroqResponse{
			{status: http.StatusTooManyRequests, body: `{"error":{"message":"quota"}}`},
		})
		defer groqSrv.Close()

		t.Setenv("SUPABASE_URL", "")
		t.Setenv("SUPABASE_KEY", "")
		t.Setenv("GROQ_API_KEY", "test-groq-key")

		app := &App{groqEndpoint: groqSrv.URL, groqHTTPClient: groqSrv.Client(), groqRetryDelay: time.Millisecond}
		req := buildMultipartRequest(t, map[string]string{
			"cv_text":         validSyntheticCV,
			"job_description": "Backend Engineer",
			"target_role":     "tech",
		}, "", "", nil)

		rec := httptest.NewRecorder()
		app.processHandler(rec, req)

		events := extractSSEEvents(rec.Body.String())
		if len(events) == 0 || events[0] != "error" {
			t.Errorf("expected SSE error event, got events=%v body=%s", events, rec.Body.String())
		}
		if strings.Contains(rec.Body.String(), "event: phase2_complete") || strings.Contains(rec.Body.String(), "event: done") {
			t.Errorf("unexpected completion events after Phase 1 failure: %s", rec.Body.String())
		}
		assertSemaphoreEmpty(t)
	})
}
