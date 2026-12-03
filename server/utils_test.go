package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
)

func TestSetCORS(t *testing.T) {
	tests := []struct {
		name          string
		allowedOrigin string
		reqOrigin     string
		method        string
		wantOrigin    string
		wantHandled   bool
		wantStatus    int
	}{
		{
			name:          "empty ALLOWED_ORIGIN defaults to wildcard",
			allowedOrigin: "",
			reqOrigin:     "https://example.com",
			method:        http.MethodGet,
			wantOrigin:    "*",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "wildcard ALLOWED_ORIGIN returns wildcard",
			allowedOrigin: "*",
			reqOrigin:     "https://anything.test",
			method:        http.MethodPost,
			wantOrigin:    "*",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "exact match in comma-separated allowlist echoes origin",
			allowedOrigin: "https://www.nextroleng.tech, https://staging.nextroleng.tech",
			reqOrigin:     "https://staging.nextroleng.tech",
			method:        http.MethodPost,
			wantOrigin:    "https://staging.nextroleng.tech",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "unlisted origin does not receive Allow-Origin header",
			allowedOrigin: "https://www.nextroleng.tech",
			reqOrigin:     "https://evil.example",
			method:        http.MethodGet,
			wantOrigin:    "",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "allows dynamic localhost port when allowlist includes localhost",
			allowedOrigin: "http://localhost:5173",
			reqOrigin:     "http://localhost:4173",
			method:        http.MethodGet,
			wantOrigin:    "http://localhost:4173",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "allows dynamic 127.0.0.1 port when allowlist includes localhost",
			allowedOrigin: "http://localhost:5173",
			reqOrigin:     "http://127.0.0.1:3000",
			method:        http.MethodGet,
			wantOrigin:    "http://127.0.0.1:3000",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "blocks localhost origin when allowlist is production-only",
			allowedOrigin: "https://www.nextroleng.tech",
			reqOrigin:     "http://localhost:5173",
			method:        http.MethodGet,
			wantOrigin:    "",
			wantHandled:   false,
			wantStatus:    http.StatusOK,
		},
		{
			name:          "OPTIONS preflight returns 204 and signals handled",
			allowedOrigin: "https://www.nextroleng.tech",
			reqOrigin:     "https://www.nextroleng.tech",
			method:        http.MethodOptions,
			wantOrigin:    "https://www.nextroleng.tech",
			wantHandled:   true,
			wantStatus:    http.StatusNoContent,
		},
	}

	app := &App{}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("ALLOWED_ORIGIN", tc.allowedOrigin)

			req := httptest.NewRequest(tc.method, "/process", nil)
			if tc.reqOrigin != "" {
				req.Header.Set("Origin", tc.reqOrigin)
			}
			rec := httptest.NewRecorder()

			handled := app.setCORS(rec, req)
			if handled != tc.wantHandled {
				t.Errorf("setCORS() handled = %v, want %v", handled, tc.wantHandled)
			}
			if got := rec.Header().Get("Access-Control-Allow-Origin"); got != tc.wantOrigin {
				t.Errorf("Access-Control-Allow-Origin = %q, want %q", got, tc.wantOrigin)
			}
			if rec.Header().Get("Access-Control-Allow-Methods") == "" {
				t.Error("expected Access-Control-Allow-Methods header to be set")
			}
			if rec.Header().Get("Access-Control-Allow-Headers") == "" {
				t.Error("expected Access-Control-Allow-Headers header to be set")
			}
			if tc.wantHandled && rec.Code != tc.wantStatus {
				t.Errorf("status code = %d, want %d", rec.Code, tc.wantStatus)
			}
		})
	}
}

func TestGetClientIP(t *testing.T) {
	tests := []struct {
		name       string
		xff        string
		remoteAddr string
		want       string
	}{
		{
			name:       "uses first IP from multi-hop X-Forwarded-For",
			xff:        "203.0.113.10, 10.0.0.1, 172.16.0.5",
			remoteAddr: "127.0.0.1:8080",
			want:       "203.0.113.10",
		},
		{
			name:       "trims whitespace around X-Forwarded-For IP",
			xff:        "  198.51.100.42  ",
			remoteAddr: "127.0.0.1:8080",
			want:       "198.51.100.42",
		},
		{
			name:       "falls back to RemoteAddr host for IPv4",
			remoteAddr: "192.0.2.55:54321",
			want:       "192.0.2.55",
		},
		{
			name:       "falls back to RemoteAddr host for IPv6",
			remoteAddr: "[2001:db8::1]:8080",
			want:       "2001:db8::1",
		},
		{
			name:       "returns raw RemoteAddr when port is absent",
			remoteAddr: "192.0.2.99",
			want:       "192.0.2.99",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			req.RemoteAddr = tc.remoteAddr
			if tc.xff != "" {
				req.Header.Set("X-Forwarded-For", tc.xff)
			}
			if got := getClientIP(req); got != tc.want {
				t.Errorf("getClientIP() = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestLogBuffer(t *testing.T) {
	t.Run("retains most recent lines up to max capacity and trims whitespace", func(t *testing.T) {
		lb := &LogBuffer{max: 3}

		inputs := []string{"  line 1 \n", "   \n\t ", "line 2\n", "line 3\n", "line 4\n"}
		for _, in := range inputs {
			n, err := lb.Write([]byte(in))
			if err != nil {
				t.Fatalf("Write(%q) unexpected error: %v", in, err)
			}
			if n != len(in) {
				t.Errorf("Write(%q) n = %d, want %d", in, n, len(in))
			}
		}

		want := []string{"line 2", "line 3", "line 4"}
		if len(lb.lines) != len(want) {
			t.Fatalf("len(lines) = %d, want %d (%v)", len(lb.lines), len(want), lb.lines)
		}
		for i, w := range want {
			if lb.lines[i] != w {
				t.Errorf("lines[%d] = %q, want %q", i, lb.lines[i], w)
			}
		}
	})

	t.Run("handles concurrent writes safely within max capacity", func(t *testing.T) {
		const maxLines = 10
		lb := &LogBuffer{max: maxLines}

		var wg sync.WaitGroup
		for i := 0; i < 50; i++ {
			wg.Add(1)
			go func(id int) {
				defer wg.Done()
				_, _ = lb.Write([]byte(fmt.Sprintf("entry-%d\n", id)))
			}(i)
		}
		wg.Wait()

		lb.mu.Lock()
		defer lb.mu.Unlock()
		if len(lb.lines) != maxLines {
			t.Errorf("len(lines) = %d, want %d", len(lb.lines), maxLines)
		}
	})
}
