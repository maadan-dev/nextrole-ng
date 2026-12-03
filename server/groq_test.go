package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func newTestGroqApp(server *httptest.Server) *App {
	return &App{
		groqEndpoint:   server.URL,
		groqHTTPClient: server.Client(),
		groqRetryDelay: time.Millisecond,
	}
}

func TestCallGroq_SuccessAndPayload(t *testing.T) {
	tests := []struct {
		name           string
		envModel       string
		wantModel      string
		isJSON         bool
		systemPrompt   string
		userPrompt     string
		wantRespFormat bool
	}{
		{
			name:           "default model with JSON response format",
			envModel:       "",
			wantModel:      DefaultGroqModel,
			isJSON:         true,
			systemPrompt:   "You are an HR expert.",
			userPrompt:     "Extract CV facts.",
			wantRespFormat: true,
		},
		{
			name:           "custom GROQ_MODEL without JSON response format",
			envModel:       "custom/test-model",
			wantModel:      "custom/test-model",
			isJSON:         false,
			systemPrompt:   "System prompt",
			userPrompt:     "Plain text prompt",
			wantRespFormat: false,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("GROQ_API_KEY", "test-secret-key")
			t.Setenv("GROQ_MODEL", tc.envModel)

			var gotMethod, gotAuth, gotContentType string
			var gotReq GroqChatRequest

			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				gotMethod = r.Method
				gotAuth = r.Header.Get("Authorization")
				gotContentType = r.Header.Get("Content-Type")
				if err := json.NewDecoder(r.Body).Decode(&gotReq); err != nil {
					t.Errorf("failed to decode request body: %v", err)
				}
				w.Header().Set("Content-Type", "application/json")
				_ = json.NewEncoder(w).Encode(GroqChatResponse{
					ID: "chatcmpl-test",
					Choices: []GroqChatChoice{
						{Message: GroqMessage{Role: "assistant", Content: `{"ok":true}`}},
					},
				})
			}))
			defer srv.Close()

			app := newTestGroqApp(srv)
			got, err := app.callGroq(context.Background(), tc.systemPrompt, tc.userPrompt, tc.isJSON)
			if err != nil {
				t.Fatalf("callGroq() unexpected error: %v", err)
			}
			if got != `{"ok":true}` {
				t.Errorf("callGroq() = %q, want %q", got, `{"ok":true}`)
			}

			if gotMethod != http.MethodPost {
				t.Errorf("method = %q, want POST", gotMethod)
			}
			if gotAuth != "Bearer test-secret-key" {
				t.Errorf("Authorization = %q, want %q", gotAuth, "Bearer test-secret-key")
			}
			if gotContentType != "application/json" {
				t.Errorf("Content-Type = %q, want application/json", gotContentType)
			}
			if gotReq.Model != tc.wantModel {
				t.Errorf("model = %q, want %q", gotReq.Model, tc.wantModel)
			}
			if gotReq.Temperature != 0.0 {
				t.Errorf("temperature = %v, want 0.0", gotReq.Temperature)
			}
			if gotReq.MaxTokens != 8192 {
				t.Errorf("max_tokens = %d, want 8192", gotReq.MaxTokens)
			}
			if len(gotReq.Messages) != 2 ||
				gotReq.Messages[0].Role != "system" || gotReq.Messages[0].Content != tc.systemPrompt ||
				gotReq.Messages[1].Role != "user" || gotReq.Messages[1].Content != tc.userPrompt {
				t.Errorf("unexpected messages payload: %+v", gotReq.Messages)
			}
			if tc.wantRespFormat {
				if gotReq.ResponseFormat == nil || gotReq.ResponseFormat.Type != "json_object" {
					t.Errorf("response_format = %+v, want json_object", gotReq.ResponseFormat)
				}
			} else if gotReq.ResponseFormat != nil {
				t.Errorf("response_format = %+v, want nil", gotReq.ResponseFormat)
			}
		})
	}
}

func TestCallGroq_MissingAPIKey(t *testing.T) {
	t.Setenv("GROQ_API_KEY", "")

	var called atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		called.Add(1)
	}))
	defer srv.Close()

	app := newTestGroqApp(srv)
	_, err := app.callGroq(context.Background(), "sys", "usr", true)
	if err == nil || !strings.Contains(err.Error(), "GROQ_API_KEY") {
		t.Fatalf("expected missing GROQ_API_KEY error, got: %v", err)
	}
	if called.Load() != 0 {
		t.Errorf("expected 0 HTTP requests when API key is missing, got %d", called.Load())
	}
}

func TestCallGroq_ErrorResponses(t *testing.T) {
	tests := []struct {
		name        string
		statusCode  int
		body        string
		wantErrPart string
	}{
		{
			name:        "malformed JSON response",
			statusCode:  http.StatusOK,
			body:        `{not valid json`,
			wantErrPart: "failed to parse groq response json",
		},
		{
			name:        "empty choices array",
			statusCode:  http.StatusOK,
			body:        `{"id":"1","choices":[]}`,
			wantErrPart: "groq returned no choices",
		},
		{
			name:        "missing choices field",
			statusCode:  http.StatusOK,
			body:        `{"id":"1"}`,
			wantErrPart: "groq returned no choices",
		},
		{
			name:        "API error object in 200 body",
			statusCode:  http.StatusOK,
			body:        `{"error":{"message":"context length exceeded","type":"invalid_request_error"}}`,
			wantErrPart: "context length exceeded",
		},
		{
			name:        "HTTP 429 maps to service_busy",
			statusCode:  http.StatusTooManyRequests,
			body:        `{"error":{"message":"rate limit"}}`,
			wantErrPart: "service_busy",
		},
		{
			name:        "HTTP 500 returns status error",
			statusCode:  http.StatusInternalServerError,
			body:        `internal error`,
			wantErrPart: "status 500",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("GROQ_API_KEY", "test-key")

			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.statusCode)
				_, _ = w.Write([]byte(tc.body))
			}))
			defer srv.Close()

			app := newTestGroqApp(srv)
			_, err := app.callGroq(context.Background(), "sys", "usr", true)
			if err == nil {
				t.Fatalf("expected error containing %q, got nil", tc.wantErrPart)
			}
			if !strings.Contains(err.Error(), tc.wantErrPart) {
				t.Errorf("error = %q, want substring %q", err.Error(), tc.wantErrPart)
			}
		})
	}
}

func TestCallGroqWithRetry(t *testing.T) {
	t.Run("does not retry on HTTP 429 service_busy", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		var attempts atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			attempts.Add(1)
			w.WriteHeader(http.StatusTooManyRequests)
		}))
		defer srv.Close()

		app := newTestGroqApp(srv)
		_, err := app.callGroqWithRetry(context.Background(), "sys", "usr", true)
		if err == nil || !strings.Contains(err.Error(), "service_busy") {
			t.Fatalf("expected service_busy error, got: %v", err)
		}
		if attempts.Load() != 1 {
			t.Errorf("attempts = %d, want 1 (429 should fail fast)", attempts.Load())
		}
	})

	t.Run("retries once after HTTP 500 and succeeds on second attempt", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		var attempts atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if attempts.Add(1) == 1 {
				w.WriteHeader(http.StatusInternalServerError)
				_, _ = w.Write([]byte("temporary failure"))
				return
			}
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(GroqChatResponse{
				Choices: []GroqChatChoice{
					{Message: GroqMessage{Role: "assistant", Content: "recovered"}},
				},
			})
		}))
		defer srv.Close()

		app := newTestGroqApp(srv)
		got, err := app.callGroqWithRetry(context.Background(), "sys", "usr", false)
		if err != nil {
			t.Fatalf("unexpected error after retry: %v", err)
		}
		if got != "recovered" {
			t.Errorf("got = %q, want %q", got, "recovered")
		}
		if attempts.Load() != 2 {
			t.Errorf("attempts = %d, want 2", attempts.Load())
		}
	})

	t.Run("exhausts retries on persistent HTTP 503", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		var attempts atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			attempts.Add(1)
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte("upstream unavailable"))
		}))
		defer srv.Close()

		app := newTestGroqApp(srv)
		_, err := app.callGroqWithRetry(context.Background(), "sys", "usr", true)
		if err == nil || !strings.Contains(err.Error(), "status 503") {
			t.Fatalf("expected status 503 error after exhausting retries, got: %v", err)
		}
		if attempts.Load() != 2 {
			t.Errorf("attempts = %d, want 2", attempts.Load())
		}
	})

	t.Run("does not sleep after final failed attempt", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		var attempts atomic.Int32
		secondAttemptDone := make(chan time.Time, 1)
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			n := attempts.Add(1)
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte("persistent failure"))
			if n == 2 {
				secondAttemptDone <- time.Now()
			}
		}))
		defer srv.Close()

		const retryDelay = 150 * time.Millisecond
		app := &App{
			groqEndpoint:   srv.URL,
			groqHTTPClient: srv.Client(),
			groqRetryDelay: retryDelay,
		}
		_, err := app.callGroqWithRetry(context.Background(), "sys", "usr", true)
		returnedAt := time.Now()

		if err == nil || !strings.Contains(err.Error(), "status 500") {
			t.Fatalf("expected status 500 error, got: %v", err)
		}
		if attempts.Load() != 2 {
			t.Fatalf("attempts = %d, want 2", attempts.Load())
		}
		afterFinal := returnedAt.Sub(<-secondAttemptDone)
		if afterFinal >= retryDelay/2 {
			t.Errorf("delayed %v after final failed attempt (retryDelay=%v); expected immediate return", afterFinal, retryDelay)
		}
	})

	t.Run("cancels promptly during retry backoff without making second attempt", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		var attempts atomic.Int32
		firstAttemptHit := make(chan struct{})
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if attempts.Add(1) == 1 {
				close(firstAttemptHit)
			}
			w.WriteHeader(http.StatusBadGateway)
			_, _ = w.Write([]byte("bad gateway"))
		}))
		defer srv.Close()

		app := &App{
			groqEndpoint:   srv.URL,
			groqHTTPClient: srv.Client(),
			groqRetryDelay: 10 * time.Second, // Long backoff that must be interrupted by cancel
		}

		ctx, cancel := context.WithCancel(context.Background())
		done := make(chan error, 1)
		go func() {
			_, err := app.callGroqWithRetry(ctx, "sys", "usr", true)
			done <- err
		}()

		<-firstAttemptHit
		cancel()

		select {
		case err := <-done:
			if !errors.Is(err, context.Canceled) {
				t.Errorf("error = %v, want context.Canceled", err)
			}
		case <-time.After(1 * time.Second):
			t.Fatal("callGroqWithRetry did not exit promptly after context cancellation during backoff")
		}
		if attempts.Load() != 1 {
			t.Errorf("attempts = %d, want 1", attempts.Load())
		}
	})

	t.Run("returns immediately when context is already cancelled before first attempt", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		var attempts atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			attempts.Add(1)
		}))
		defer srv.Close()

		ctx, cancel := context.WithCancel(context.Background())
		cancel()

		app := newTestGroqApp(srv)
		_, err := app.callGroqWithRetry(ctx, "sys", "usr", true)
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("error = %v, want context.Canceled", err)
		}
		if attempts.Load() != 0 {
			t.Errorf("attempts = %d, want 0 when context already cancelled", attempts.Load())
		}
	})
}

func TestCallGroq_NetworkErrorAndTimeout(t *testing.T) {
	t.Run("returns error on unreachable server and exhausts retries", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
		closedURL := srv.URL
		client := srv.Client()
		srv.Close() // Force immediate connection refused

		app := &App{
			groqEndpoint:   closedURL,
			groqHTTPClient: client,
			groqRetryDelay: time.Millisecond,
		}
		_, err := app.callGroqWithRetry(context.Background(), "sys", "usr", true)
		if err == nil || !strings.Contains(err.Error(), "groq http request failed") {
			t.Fatalf("expected network error, got: %v", err)
		}
	})

	t.Run("respects context timeout on slow server", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		unblock := make(chan struct{})
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			select {
			case <-unblock:
			case <-r.Context().Done():
			}
		}))
		defer func() {
			close(unblock)
			srv.Close()
		}()

		app := newTestGroqApp(srv)
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Millisecond)
		defer cancel()

		_, err := app.callGroq(ctx, "sys", "usr", true)
		if err == nil {
			t.Fatal("expected timeout error, got nil")
		}
		if !strings.Contains(err.Error(), "deadline exceeded") && !strings.Contains(err.Error(), "Timeout") {
			t.Errorf("expected timeout/deadline error, got: %v", err)
		}
	})
}
