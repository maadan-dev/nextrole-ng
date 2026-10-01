package main

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

var sharedHTTPClient = &http.Client{Timeout: 10 * time.Second}

type LogBuffer struct {
	mu    sync.Mutex
	lines []string
	max   int
}

func (lb *LogBuffer) Write(p []byte) (n int, err error) {
	lb.mu.Lock()
	defer lb.mu.Unlock()
	line := strings.TrimSpace(string(p))
	if line != "" {
		lb.lines = append(lb.lines, line)
		if len(lb.lines) > lb.max {
			lb.lines = lb.lines[1:]
		}
	}
	return len(p), nil
}

var appLogBuffer = &LogBuffer{max: 50}

// sseWriteMu protects concurrent writes to the SSE ResponseWriter.
// The heartbeat goroutine and main handler both write to the same writer;
// http.ResponseWriter is NOT safe for concurrent use.
var sseWriteMu sync.Mutex

func sendSSE(w http.ResponseWriter, flusher http.Flusher, event string, data interface{}) {
	jsonData, err := json.Marshal(data)
	if err != nil {
		return
	}
	sseWriteMu.Lock()
	fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event, jsonData)
	flusher.Flush()
	sseWriteMu.Unlock()
}

// getSupabaseWriteKey returns the service_role key for write operations,
// falling back to the anon key if not configured.
func getSupabaseWriteKey() string {
	if sk := os.Getenv("SUPABASE_SERVICE_KEY"); sk != "" {
		return sk
	}
	return os.Getenv("SUPABASE_KEY")
}

func getClientIP(r *http.Request) string {
	xff := r.Header.Get("X-Forwarded-For")
	if xff != "" {
		ips := strings.Split(xff, ",")
		if len(ips) > 0 {
			return strings.TrimSpace(ips[0])
		}
	}
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return ip
}

func (a *App) setCORS(w http.ResponseWriter, r *http.Request) bool {
	origin := r.Header.Get("Origin")
	allowedOrigin := os.Getenv("ALLOWED_ORIGIN")

	if allowedOrigin == "" || allowedOrigin == "*" {
		w.Header().Set("Access-Control-Allow-Origin", "*")
	} else {
		allowedOrigins := strings.Split(allowedOrigin, ",")
		matched := false
		for _, o := range allowedOrigins {
			if strings.TrimSpace(o) == origin {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				matched = true
				break
			}
		}
		// In local development, also allow any localhost port if origin is localhost or 127.0.0.1
		if !matched && (strings.HasPrefix(origin, "http://localhost:") || strings.HasPrefix(origin, "http://127.0.0.1:")) {
			for _, o := range allowedOrigins {
				if strings.Contains(o, "localhost") || strings.Contains(o, "127.0.0.1") {
					w.Header().Set("Access-Control-Allow-Origin", origin)
					break
				}
			}
		}
	}

	w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, PUT, DELETE")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin, sentry-trace, baggage")

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return true
	}
	return false
}

func getFrontendURL(r *http.Request) string {
	frontendURL := os.Getenv("FRONTEND_URL")
	if frontendURL == "" {
		frontendURL = os.Getenv("ALLOWED_ORIGIN")
	}

	if frontendURL == "" || frontendURL == "*" {
		if r != nil {
			scheme := "https"
			if r.TLS == nil && strings.ToLower(r.Header.Get("X-Forwarded-Proto")) != "https" {
				scheme = "http"
			}
			frontendURL = fmt.Sprintf("%s://%s", scheme, r.Host)
		} else {
			frontendURL = "https://www.nextroleng.tech"
		}
	}

	frontendURL = strings.TrimSpace(strings.Split(frontendURL, ",")[0])
	frontendURL = strings.TrimRight(frontendURL, "/")
	if frontendURL == "" {
		frontendURL = "https://www.nextroleng.tech"
	}
	return frontendURL
}
