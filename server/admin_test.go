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

func resetAdminState() {
	adminSessions.Range(func(k, _ any) bool {
		adminSessions.Delete(k)
		return true
	})
	adminLoginAttemptsMu.Lock()
	adminLoginAttempts.Range(func(k, _ any) bool {
		adminLoginAttempts.Delete(k)
		return true
	})
	adminLoginAttemptsMu.Unlock()
}

func seedValidAdminToken(token string) {
	adminSessions.Store(token, time.Now().Add(24*time.Hour))
}

func TestAdminLoginHandler(t *testing.T) {
	t.Cleanup(resetAdminState)

	t.Run("rejects non-POST and malformed JSON", func(t *testing.T) {
		resetAdminState()
		t.Setenv("ADMIN_KEY", "super-secret")
		t.Setenv("ALLOWED_ORIGIN", "*")
		app := &App{}

		recGet := httptest.NewRecorder()
		app.adminLoginHandler(recGet, httptest.NewRequest(http.MethodGet, "/admin/login", nil))
		if recGet.Code != http.StatusMethodNotAllowed {
			t.Errorf("GET status = %d, want 405", recGet.Code)
		}

		recBad := httptest.NewRecorder()
		app.adminLoginHandler(recBad, httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader("{bad")))
		if recBad.Code != http.StatusBadRequest {
			t.Errorf("malformed JSON status = %d, want 400", recBad.Code)
		}
	})

	t.Run("rejects login when ADMIN_KEY is empty", func(t *testing.T) {
		resetAdminState()
		t.Setenv("ADMIN_KEY", "")
		t.Setenv("ALLOWED_ORIGIN", "*")
		app := &App{}

		req := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":""}`))
		req.RemoteAddr = "198.51.100.10:1234"
		rec := httptest.NewRecorder()
		app.adminLoginHandler(rec, req)

		if rec.Code != http.StatusUnauthorized || !strings.Contains(rec.Body.String(), "invalid_password") {
			t.Fatalf("expected 401 invalid_password for empty ADMIN_KEY, got status=%d body=%s", rec.Code, rec.Body.String())
		}
	})

	t.Run("tracks failed attempts, locks out after 5 failures, and resets after 1h expiry", func(t *testing.T) {
		resetAdminState()
		t.Setenv("ADMIN_KEY", "correct-horse-battery")
		t.Setenv("ALLOWED_ORIGIN", "*")
		app := &App{}
		ip := "203.0.113.77"

		// 5 failed attempts return 401 and increment counter to 5.
		for i := 1; i <= 5; i++ {
			req := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":"wrong"}`))
			req.Header.Set("X-Forwarded-For", ip)
			rec := httptest.NewRecorder()
			app.adminLoginHandler(rec, req)
			if rec.Code != http.StatusUnauthorized {
				t.Fatalf("attempt %d status = %d, want 401", i, rec.Code)
			}
		}

		// 6th attempt (even with correct password) is locked out with 429.
		reqLocked := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":"correct-horse-battery"}`))
		reqLocked.Header.Set("X-Forwarded-For", ip)
		recLocked := httptest.NewRecorder()
		app.adminLoginHandler(recLocked, reqLocked)
		if recLocked.Code != http.StatusTooManyRequests || !strings.Contains(recLocked.Body.String(), "rate_limited") {
			t.Fatalf("expected 429 rate_limited, got status=%d body=%s", recLocked.Code, recLocked.Body.String())
		}

		// Locked-out IP sending malformed JSON must still receive 429 rate_limited (not 400).
		reqLockedBadJSON := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{malformed`))
		reqLockedBadJSON.Header.Set("X-Forwarded-For", ip)
		recLockedBadJSON := httptest.NewRecorder()
		app.adminLoginHandler(recLockedBadJSON, reqLockedBadJSON)
		if recLockedBadJSON.Code != http.StatusTooManyRequests || !strings.Contains(recLockedBadJSON.Body.String(), "rate_limited") {
			t.Fatalf("expected 429 rate_limited for locked-out IP with malformed JSON, got status=%d body=%s", recLockedBadJSON.Code, recLockedBadJSON.Body.String())
		}

		// Simulate 1-hour lockout window expiry without sleeping.
		adminLoginAttempts.Store(ip, &loginAttempt{
			count:       5,
			windowStart: time.Now().Add(-2 * time.Hour),
		})

		reqAfterExpiry := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":"correct-horse-battery"}`))
		reqAfterExpiry.Header.Set("X-Forwarded-For", ip)
		recAfterExpiry := httptest.NewRecorder()
		app.adminLoginHandler(recAfterExpiry, reqAfterExpiry)
		if recAfterExpiry.Code != http.StatusOK {
			t.Fatalf("expected 200 after lockout expiry, got status=%d body=%s", recAfterExpiry.Code, recAfterExpiry.Body.String())
		}

		var resp map[string]string
		if err := json.NewDecoder(recAfterExpiry.Body).Decode(&resp); err != nil {
			t.Fatalf("failed to decode login response: %v", err)
		}
		token := resp["token"]
		if len(token) != 64 {
			t.Errorf("token length = %d, want 64", len(token))
		}
		if _, err := hex.DecodeString(token); err != nil {
			t.Errorf("token is not valid hex: %v", err)
		}
		// Successful login clears attempt tracking and stores valid session.
		if _, stillTracked := adminLoginAttempts.Load(ip); stillTracked {
			t.Error("expected failed login attempts to be cleared after successful login")
		}
		if _, exists := adminSessions.Load(token); !exists {
			t.Error("expected issued session token to be stored in adminSessions")
		}
	})
}

func TestAdminLoginHandler_ConcurrentAttemptsAndLockout(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()
	t.Setenv("ADMIN_KEY", "concurrent-secret")
	t.Setenv("ALLOWED_ORIGIN", "*")

	app := &App{}
	ip := "198.51.100.88"

	// 1. Fire 15 concurrent failed attempts from the same IP.
	const totalFailed = 15
	start := make(chan struct{})
	var wg sync.WaitGroup
	var unauthorizedCount, rateLimitedCount atomic.Int32

	for i := 0; i < totalFailed; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			req := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":"wrong"}`))
			req.Header.Set("X-Forwarded-For", ip)
			rec := httptest.NewRecorder()
			app.adminLoginHandler(rec, req)
			switch rec.Code {
			case http.StatusUnauthorized:
				unauthorizedCount.Add(1)
			case http.StatusTooManyRequests:
				rateLimitedCount.Add(1)
			default:
				t.Errorf("unexpected status code: %d", rec.Code)
			}
		}()
	}
	close(start)
	wg.Wait()

	if unauthorizedCount.Load() != 5 {
		t.Errorf("401 Unauthorized count = %d, want strictly 5", unauthorizedCount.Load())
	}
	if rateLimitedCount.Load() != totalFailed-5 {
		t.Errorf("429 TooManyRequests count = %d, want strictly %d", rateLimitedCount.Load(), totalFailed-5)
	}

	adminLoginAttemptsMu.Lock()
	val, ok := adminLoginAttempts.Load(ip)
	var recordedCount int
	if ok {
		recordedCount = val.(*loginAttempt).count
	}
	adminLoginAttemptsMu.Unlock()

	if !ok {
		t.Fatal("expected login attempt entry for IP")
	}
	if recordedCount != 5 {
		t.Errorf("recorded attempt count = %d, want strictly 5", recordedCount)
	}

	// 2. While locked out, 10 concurrent requests with the CORRECT password must all be rejected with 429.
	const lockedBurst = 10
	startLocked := make(chan struct{})
	var lockedRejected atomic.Int32
	for i := 0; i < lockedBurst; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-startLocked
			req := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":"concurrent-secret"}`))
			req.Header.Set("X-Forwarded-For", ip)
			rec := httptest.NewRecorder()
			app.adminLoginHandler(rec, req)
			if rec.Code == http.StatusTooManyRequests {
				lockedRejected.Add(1)
			} else {
				t.Errorf("locked-out request bypassed lockout with status %d", rec.Code)
			}
		}()
	}
	close(startLocked)
	wg.Wait()

	if lockedRejected.Load() != lockedBurst {
		t.Errorf("locked-out 429 count = %d, want %d", lockedRejected.Load(), lockedBurst)
	}

	// 3. After the 1-hour lockout window expires, a valid login resets state and succeeds.
	adminLoginAttemptsMu.Lock()
	adminLoginAttempts.Store(ip, &loginAttempt{
		count:       5,
		windowStart: time.Now().Add(-2 * time.Hour),
	})
	adminLoginAttemptsMu.Unlock()

	reqReset := httptest.NewRequest(http.MethodPost, "/admin/login", strings.NewReader(`{"password":"concurrent-secret"}`))
	reqReset.Header.Set("X-Forwarded-For", ip)
	recReset := httptest.NewRecorder()
	app.adminLoginHandler(recReset, reqReset)
	if recReset.Code != http.StatusOK {
		t.Errorf("expected 200 OK after lockout window expiry, got %d (%s)", recReset.Code, recReset.Body.String())
	}
}

func TestValidateAdminSession(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()

	seedValidAdminToken("valid-token-123")
	adminSessions.Store("expired-token-456", time.Now().Add(-1*time.Minute))

	tests := []struct {
		name       string
		authHeader string
		want       bool
	}{
		{name: "missing Authorization header", authHeader: "", want: false},
		{name: "malformed Basic auth header", authHeader: "Basic dXNlcjpwYXNz", want: false},
		{name: "malformed Bearer without space", authHeader: "Bearervalid-token-123", want: false},
		{name: "unknown bearer token", authHeader: "Bearer unknown-token", want: false},
		{name: "valid unexpired session token", authHeader: "Bearer valid-token-123", want: true},
		{name: "expired session token", authHeader: "Bearer expired-token-456", want: false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/admin/users", nil)
			if tc.authHeader != "" {
				req.Header.Set("Authorization", tc.authHeader)
			}
			if got := validateAdminSession(req); got != tc.want {
				t.Errorf("validateAdminSession() = %v, want %v", got, tc.want)
			}
		})
	}

	// Verify expired token was evicted on validation.
	if _, exists := adminSessions.Load("expired-token-456"); exists {
		t.Error("expected expired session token to be deleted from adminSessions")
	}
}

func TestAdminAuthCORS(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()
	seedValidAdminToken("cors-valid-token")

	app := &App{}

	t.Run("allowed origin with valid token proceeds and sets CORS headers", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "https://www.nextroleng.tech")
		req := httptest.NewRequest(http.MethodGet, "/admin/users", nil)
		req.Header.Set("Origin", "https://www.nextroleng.tech")
		req.Header.Set("Authorization", "Bearer cors-valid-token")
		rec := httptest.NewRecorder()

		blocked := app.adminAuthCORS(rec, req)
		if blocked {
			t.Fatal("expected adminAuthCORS to allow authenticated request")
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "https://www.nextroleng.tech" {
			t.Errorf("Allow-Origin = %q, want https://www.nextroleng.tech", got)
		}
		if rec.Header().Get("Access-Control-Allow-Methods") == "" || rec.Header().Get("Access-Control-Allow-Headers") == "" {
			t.Error("expected CORS methods and headers to be set")
		}
	})

	t.Run("disallowed origin omits Allow-Origin and unauthenticated request returns 401", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "https://www.nextroleng.tech")
		req := httptest.NewRequest(http.MethodGet, "/admin/users", nil)
		req.Header.Set("Origin", "https://evil.example")
		rec := httptest.NewRecorder()

		blocked := app.adminAuthCORS(rec, req)
		if !blocked {
			t.Fatal("expected unauthenticated request to be blocked")
		}
		if rec.Code != http.StatusUnauthorized {
			t.Errorf("status = %d, want 401", rec.Code)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Errorf("expected empty Allow-Origin for disallowed origin, got %q", got)
		}
	})

	t.Run("OPTIONS preflight succeeds with 204 without requiring Authorization", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "https://www.nextroleng.tech")
		req := httptest.NewRequest(http.MethodOptions, "/admin/users", nil)
		req.Header.Set("Origin", "https://www.nextroleng.tech")
		rec := httptest.NewRecorder()

		blocked := app.adminAuthCORS(rec, req)
		if !blocked {
			t.Fatal("expected OPTIONS preflight to terminate handler early")
		}
		if rec.Code != http.StatusNoContent {
			t.Errorf("OPTIONS status = %d, want 204", rec.Code)
		}
	})
}

func TestAdminUsersHandler(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()
	seedValidAdminToken("users-token")
	app := &App{}

	t.Run("rejects unauthenticated and non-GET requests", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "*")

		recUnauth := httptest.NewRecorder()
		app.adminUsersHandler(recUnauth, httptest.NewRequest(http.MethodGet, "/admin/users", nil))
		if recUnauth.Code != http.StatusUnauthorized {
			t.Errorf("unauthenticated status = %d, want 401", recUnauth.Code)
		}

		reqPost := httptest.NewRequest(http.MethodPost, "/admin/users", nil)
		reqPost.Header.Set("Authorization", "Bearer users-token")
		recPost := httptest.NewRecorder()
		app.adminUsersHandler(recPost, reqPost)
		if recPost.Code != http.StatusMethodNotAllowed {
			t.Errorf("POST status = %d, want 405", recPost.Code)
		}
	})

	t.Run("proxies user list from Supabase on authenticated GET", func(t *testing.T) {
		wantJSON := `[{"user_id":"u1","usage_count":2,"usage_limit":3,"name":"Ada"}]`
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/rest/v1/usage_tracking" || r.Method != http.MethodGet {
				t.Errorf("unexpected Supabase request: %s %s", r.Method, r.URL.Path)
			}
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(wantJSON))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		req := httptest.NewRequest(http.MethodGet, "/admin/users", nil)
		req.Header.Set("Authorization", "Bearer users-token")
		rec := httptest.NewRecorder()
		app.adminUsersHandler(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if strings.TrimSpace(rec.Body.String()) != wantJSON {
			t.Errorf("body = %s, want %s", rec.Body.String(), wantJSON)
		}
	})

	t.Run("returns 500 on Supabase failure", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusInternalServerError)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		req := httptest.NewRequest(http.MethodGet, "/admin/users", nil)
		req.Header.Set("Authorization", "Bearer users-token")
		rec := httptest.NewRecorder()
		app.adminUsersHandler(rec, req)

		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})
}

func TestAdminGrantHandler(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()
	seedValidAdminToken("grant-token")
	app := &App{}

	t.Run("enforces authentication, method, and input validation", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "*")

		recUnauth := httptest.NewRecorder()
		app.adminGrantHandler(recUnauth, httptest.NewRequest(http.MethodPost, "/admin/grant", strings.NewReader(`{"user_id":"u1","usage_limit":10}`)))
		if recUnauth.Code != http.StatusUnauthorized {
			t.Errorf("unauthenticated status = %d, want 401", recUnauth.Code)
		}

		reqGet := httptest.NewRequest(http.MethodGet, "/admin/grant", nil)
		reqGet.Header.Set("Authorization", "Bearer grant-token")
		recGet := httptest.NewRecorder()
		app.adminGrantHandler(recGet, reqGet)
		if recGet.Code != http.StatusMethodNotAllowed {
			t.Errorf("GET status = %d, want 405", recGet.Code)
		}

		reqMissingUID := httptest.NewRequest(http.MethodPost, "/admin/grant", strings.NewReader(`{"usage_limit":5}`))
		reqMissingUID.Header.Set("Authorization", "Bearer grant-token")
		recMissingUID := httptest.NewRecorder()
		app.adminGrantHandler(recMissingUID, reqMissingUID)
		if recMissingUID.Code != http.StatusBadRequest {
			t.Errorf("missing user_id status = %d, want 400", recMissingUID.Code)
		}

		reqBadJSON := httptest.NewRequest(http.MethodPost, "/admin/grant", strings.NewReader(`{bad`))
		reqBadJSON.Header.Set("Authorization", "Bearer grant-token")
		recBadJSON := httptest.NewRecorder()
		app.adminGrantHandler(recBadJSON, reqBadJSON)
		if recBadJSON.Code != http.StatusBadRequest {
			t.Errorf("bad JSON status = %d, want 400", recBadJSON.Code)
		}
	})

	t.Run("grants credits via Supabase upsert (including for a new/unseen user_id)", func(t *testing.T) {
		var upserted map[string]interface{}
		var preferHeader string
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			preferHeader = r.Header.Get("Prefer")
			_ = json.NewDecoder(r.Body).Decode(&upserted)
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		req := httptest.NewRequest(http.MethodPost, "/admin/grant", strings.NewReader(`{"user_id":"new-or-existing-u1","usage_limit":10}`))
		req.Header.Set("Authorization", "Bearer grant-token")
		rec := httptest.NewRecorder()
		app.adminGrantHandler(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200 (body: %s)", rec.Code, rec.Body.String())
		}
		if preferHeader != "resolution=merge-duplicates" {
			t.Errorf("Prefer header = %q, want resolution=merge-duplicates", preferHeader)
		}
		var resp map[string]interface{}
		_ = json.NewDecoder(rec.Body).Decode(&resp)
		if resp["success"] != true || resp["user_id"] != "new-or-existing-u1" || resp["new_limit"] != float64(10) {
			t.Errorf("unexpected grant response: %+v", resp)
		}
	})

	t.Run("returns 500 when Supabase rejects upsert (e.g., 404 or 500)", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusNotFound)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		req := httptest.NewRequest(http.MethodPost, "/admin/grant", strings.NewReader(`{"user_id":"missing-u","usage_limit":5}`))
		req.Header.Set("Authorization", "Bearer grant-token")
		rec := httptest.NewRecorder()
		app.adminGrantHandler(rec, req)

		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})
}

func TestAdminLogsHandler(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()
	seedValidAdminToken("logs-token")

	// Preserve and restore global appLogBuffer lines.
	appLogBuffer.mu.Lock()
	origLines := append([]string(nil), appLogBuffer.lines...)
	appLogBuffer.mu.Unlock()
	t.Cleanup(func() {
		appLogBuffer.mu.Lock()
		appLogBuffer.lines = origLines
		appLogBuffer.mu.Unlock()
	})

	app := &App{}

	t.Run("enforces authentication and GET method", func(t *testing.T) {
		recUnauth := httptest.NewRecorder()
		app.adminLogsHandler(recUnauth, httptest.NewRequest(http.MethodGet, "/admin/logs", nil))
		if recUnauth.Code != http.StatusUnauthorized {
			t.Errorf("unauthenticated status = %d, want 401", recUnauth.Code)
		}

		reqPost := httptest.NewRequest(http.MethodPost, "/admin/logs", nil)
		reqPost.Header.Set("Authorization", "Bearer logs-token")
		recPost := httptest.NewRecorder()
		app.adminLogsHandler(recPost, reqPost)
		if recPost.Code != http.StatusMethodNotAllowed {
			t.Errorf("POST status = %d, want 405", recPost.Code)
		}
	})

	t.Run("returns empty logs array when buffer is empty", func(t *testing.T) {
		appLogBuffer.mu.Lock()
		appLogBuffer.lines = nil
		appLogBuffer.mu.Unlock()

		req := httptest.NewRequest(http.MethodGet, "/admin/logs", nil)
		req.Header.Set("Authorization", "Bearer logs-token")
		rec := httptest.NewRecorder()
		app.adminLogsHandler(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		var resp struct {
			Logs []string `json:"logs"`
		}
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("failed to decode logs: %v", err)
		}
		if len(resp.Logs) != 0 {
			t.Errorf("expected empty logs, got %v", resp.Logs)
		}
	})

	t.Run("returns buffered log lines", func(t *testing.T) {
		appLogBuffer.mu.Lock()
		appLogBuffer.lines = []string{"[SUCCESS] Ada | tech | 85", "[CACHE HIT] hash123"}
		appLogBuffer.mu.Unlock()

		req := httptest.NewRequest(http.MethodGet, "/admin/logs", nil)
		req.Header.Set("Authorization", "Bearer logs-token")
		rec := httptest.NewRecorder()
		app.adminLogsHandler(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		var resp struct {
			Logs []string `json:"logs"`
		}
		_ = json.NewDecoder(rec.Body).Decode(&resp)
		if len(resp.Logs) != 2 || resp.Logs[0] != "[SUCCESS] Ada | tech | 85" {
			t.Errorf("unexpected logs response: %+v", resp.Logs)
		}
	})
}

func TestAdminAnalyticsHandler(t *testing.T) {
	t.Cleanup(resetAdminState)
	resetAdminState()
	seedValidAdminToken("analytics-token")
	app := &App{}

	t.Run("enforces authentication and GET method", func(t *testing.T) {
		recUnauth := httptest.NewRecorder()
		app.adminAnalyticsHandler(recUnauth, httptest.NewRequest(http.MethodGet, "/admin/analytics", nil))
		if recUnauth.Code != http.StatusUnauthorized {
			t.Errorf("unauthenticated status = %d, want 401", recUnauth.Code)
		}

		reqPost := httptest.NewRequest(http.MethodPost, "/admin/analytics", nil)
		reqPost.Header.Set("Authorization", "Bearer analytics-token")
		recPost := httptest.NewRecorder()
		app.adminAnalyticsHandler(recPost, reqPost)
		if recPost.Code != http.StatusMethodNotAllowed {
			t.Errorf("POST status = %d, want 405", recPost.Code)
		}
	})

	t.Run("streams analytics JSON from Supabase RPC", func(t *testing.T) {
		wantJSON := `{"total_users":120,"avg_score":74.5}`
		var gotMethod, gotPath string
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotMethod = r.Method
			gotPath = r.URL.Path
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(wantJSON))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		req := httptest.NewRequest(http.MethodGet, "/admin/analytics", nil)
		req.Header.Set("Authorization", "Bearer analytics-token")
		rec := httptest.NewRecorder()
		app.adminAnalyticsHandler(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if gotMethod != http.MethodPost || gotPath != "/rest/v1/rpc/get_admin_analytics" {
			t.Errorf("Supabase RPC call = %s %s, want POST /rest/v1/rpc/get_admin_analytics", gotMethod, gotPath)
		}
		if strings.TrimSpace(rec.Body.String()) != wantJSON {
			t.Errorf("body = %s, want %s", rec.Body.String(), wantJSON)
		}
	})

	t.Run("returns 500 on Supabase RPC failure", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusInternalServerError)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		req := httptest.NewRequest(http.MethodGet, "/admin/analytics", nil)
		req.Header.Set("Authorization", "Bearer analytics-token")
		rec := httptest.NewRecorder()
		app.adminAnalyticsHandler(rec, req)

		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})
}
