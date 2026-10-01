package main

import (
	"bytes"
	crand "crypto/rand"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

var adminSessions sync.Map // token → expiry time.Time

// adminLoginAttempts tracks failed login attempts per IP for rate limiting.
// Maps IP string → *loginAttempt
var adminLoginAttempts sync.Map

func (a *App) adminLoginHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// SEC-4: Rate limit admin login to 5 attempts per IP per hour
	clientIP := getClientIP(r)
	if val, ok := adminLoginAttempts.Load(clientIP); ok {
		attempt := val.(*loginAttempt)
		if time.Since(attempt.windowStart) > time.Hour {
			// Window expired, reset
			attempt.count = 0
			attempt.windowStart = time.Now()
		} else if attempt.count >= 5 {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			json.NewEncoder(w).Encode(map[string]string{
				"error":   "rate_limited",
				"message": "Too many login attempts. Try again in 1 hour.",
			})
			return
		}
	}

	var body struct {
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "Invalid body", http.StatusBadRequest)
		return
	}

	// SEC-4: Constant-time comparison to prevent timing attacks
	adminKey := os.Getenv("ADMIN_KEY")
	if adminKey == "" || subtle.ConstantTimeCompare([]byte(body.Password), []byte(adminKey)) != 1 {
		// Track failed attempt
		val, _ := adminLoginAttempts.LoadOrStore(clientIP, &loginAttempt{windowStart: time.Now()})
		attempt := val.(*loginAttempt)
		attempt.count++

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "invalid_password"})
		return
	}

	// Success — clear any failed attempts for this IP
	adminLoginAttempts.Delete(clientIP)

	// Generate session token
	token := make([]byte, 32)
	crand.Read(token)
	sessionToken := fmt.Sprintf("%x", token)

	// Store with 24h expiry
	adminSessions.Store(sessionToken, time.Now().Add(24*time.Hour))

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"token": sessionToken})
}

func validateAdminSession(r *http.Request) bool {
	authHeader := r.Header.Get("Authorization")
	if !strings.HasPrefix(authHeader, "Bearer ") {
		return false
	}
	token := strings.TrimPrefix(authHeader, "Bearer ")

	val, ok := adminSessions.Load(token)
	if !ok {
		return false
	}

	expiry, ok := val.(time.Time)
	if !ok || time.Now().After(expiry) {
		adminSessions.Delete(token)
		return false
	}
	return true
}

func (a *App) adminAuthCORS(w http.ResponseWriter, r *http.Request) bool {
	if a.setCORS(w, r) {
		return true
	}
	if r.Method == http.MethodOptions {
		return false
	}
	if !validateAdminSession(r) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "unauthorized"})
		return true
	}
	return false
}

func (a *App) adminUsersHandler(w http.ResponseWriter, r *http.Request) {
	if a.adminAuthCORS(w, r) {
		return
	}
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	url := fmt.Sprintf("%s/rest/v1/usage_tracking?order=created_at.desc&select=*", supabaseURL)
	req, _ := http.NewRequest("GET", url, nil)
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+supabaseKey)

	resp, err := sharedHTTPClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		http.Error(w, "Supabase communication error", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	w.Header().Set("Content-Type", "application/json")
	io.Copy(w, resp.Body)
}

func (a *App) adminGrantHandler(w http.ResponseWriter, r *http.Request) {
	if a.adminAuthCORS(w, r) {
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		UserID     string `json:"user_id"`
		UsageLimit int    `json:"usage_limit"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.UserID == "" {
		http.Error(w, "Invalid input", http.StatusBadRequest)
		return
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	upsertURL := fmt.Sprintf("%s/rest/v1/usage_tracking", supabaseURL)
	body, _ := json.Marshal(map[string]interface{}{
		"user_id":     req.UserID,
		"usage_limit": req.UsageLimit,
	})
	uReqPost, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
	uReqPost.Header.Set("apikey", supabaseKey)
	uReqPost.Header.Set("Authorization", "Bearer "+getSupabaseWriteKey())
	uReqPost.Header.Set("Content-Type", "application/json")
	uReqPost.Header.Set("Prefer", "resolution=merge-duplicates")

	respPost, err := sharedHTTPClient.Do(uReqPost)
	if err != nil || respPost.StatusCode >= 400 {
		http.Error(w, "Supabase update error", http.StatusInternalServerError)
		return
	}
	defer respPost.Body.Close()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":   true,
		"user_id":   req.UserID,
		"new_limit": req.UsageLimit,
	})
}

func (a *App) adminLogsHandler(w http.ResponseWriter, r *http.Request) {
	if a.adminAuthCORS(w, r) {
		return
	}
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	appLogBuffer.mu.Lock()
	lines := make([]string, len(appLogBuffer.lines))
	copy(lines, appLogBuffer.lines)
	appLogBuffer.mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{"logs": lines})
}

func (a *App) adminAnalyticsHandler(w http.ResponseWriter, r *http.Request) {
	if a.adminAuthCORS(w, r) {
		return
	}
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	// Call optimized RPC
	rpcURL := fmt.Sprintf("%s/rest/v1/rpc/get_admin_analytics", supabaseURL)
	req, _ := http.NewRequest("POST", rpcURL, nil) // RPCs are POST
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+supabaseKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := sharedHTTPClient.Do(req)
	if err != nil || resp.StatusCode >= 400 {
		log.Printf("[ADMIN-ANALYTICS] RPC failed: %v", err)
		http.Error(w, "Analytics fetch failed", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	w.Header().Set("Content-Type", "application/json")
	io.Copy(w, resp.Body) // Directly stream the JSON from Supabase to the client
}
