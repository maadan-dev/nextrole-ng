package main

import (
	"bytes"
	crand "crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"sync"
	"time"
)

var saveRateLimiter sync.Map // user_id → *saveRateEntry
var saveRateLimiterMu sync.Mutex

var emailRegex = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)

func sendResultsEmail(toEmail, token, role string, score int) {
	resendKey := os.Getenv("RESEND_API_KEY")
	if resendKey == "" {
		log.Printf("[EMAIL] RESEND_API_KEY not set — skipping email delivery")
		return
	}

	fromEmail := os.Getenv("RESEND_FROM_EMAIL")
	if fromEmail == "" {
		fromEmail = "NextRole NG <noreply@nextroleng.tech>"
	}

	resultURL := fmt.Sprintf("https://www.nextroleng.tech/results/%s", token)

	roleLine := "your CV"
	if role != "" {
		roleLine = fmt.Sprintf("your CV for <strong>%s</strong>", role)
	}

	htmlBody := fmt.Sprintf(`
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; background: #0F1117; color: #fff; border-radius: 16px; overflow: hidden;">
  <div style="padding: 40px 32px; text-align: center;">
    <img src="https://www.nextroleng.tech/logo-transparent.webp" alt="NextRole NG" style="height: 40px; margin-bottom: 24px;" />
    <h1 style="font-size: 22px; font-weight: 800; margin: 0 0 8px;">Your Results Are Saved</h1>
    <p style="color: rgba(255,255,255,0.5); font-size: 14px; margin: 0 0 32px;">We analyzed %s and scored you <strong style="color: #14B8A6;">%d%%</strong></p>
    <a href="%s" style="display: inline-block; padding: 14px 32px; background: #14B8A6; color: #0F1117; font-weight: 800; font-size: 15px; border-radius: 12px; text-decoration: none;">View My Full Results →</a>
    <p style="color: rgba(255,255,255,0.25); font-size: 11px; margin-top: 32px;">This link is permanent. Bookmark it or save this email.</p>
  </div>
  <div style="padding: 16px 32px; background: rgba(255,255,255,0.03); border-top: 1px solid rgba(255,255,255,0.05); text-align: center;">
    <p style="color: rgba(255,255,255,0.2); font-size: 10px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700; margin: 0;">Professional AI CV Optimization • nextroleng.tech</p>
  </div>
</div>
`, roleLine, score, resultURL)

	payload := map[string]interface{}{
		"from":    fromEmail,
		"to":      []string{toEmail},
		"subject": fmt.Sprintf("Your NextRole NG Results — %d%% Match Score", score),
		"html":    htmlBody,
	}

	jsonData, _ := json.Marshal(payload)
	req, err := http.NewRequest("POST", "https://api.resend.com/emails", bytes.NewReader(jsonData))
	if err != nil {
		log.Printf("[EMAIL] Failed to create request: %v", err)
		return
	}
	req.Header.Set("Authorization", "Bearer "+resendKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := sharedHTTPClient.Do(req)
	if err != nil {
		log.Printf("[EMAIL] Resend API call failed: %v", err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		body, _ := io.ReadAll(resp.Body)
		log.Printf("[EMAIL] Resend error (%d): %s", resp.StatusCode, string(body))
	} else {
		log.Printf("[EMAIL] Sent results email to %s (token: %s)", toEmail, token[:8])
	}
}

func (a *App) saveResultsHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Email        string          `json:"email"`
		UserID       string          `json:"user_id"`
		Role         string          `json:"role"`
		Score        int             `json:"score"`
		AnalysisJSON json.RawMessage `json:"analysis_json"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	// Validate
	if req.Email == "" || !emailRegex.MatchString(req.Email) {
		http.Error(w, "Invalid email address", http.StatusBadRequest)
		return
	}
	if req.UserID == "" {
		http.Error(w, "Missing user_id", http.StatusBadRequest)
		return
	}
	if len(req.AnalysisJSON) == 0 {
		http.Error(w, "Missing analysis data", http.StatusBadRequest)
		return
	}

	// Rate limit: max 3 saves per user per hour (atomic check-and-increment)
	saveRateLimiterMu.Lock()
	now := time.Now()
	rateLimited := false
	if val, ok := saveRateLimiter.Load(req.UserID); ok {
		entry := val.(*saveRateEntry)
		if now.Sub(entry.windowStart) < time.Hour {
			if entry.count >= 3 {
				rateLimited = true
			} else {
				entry.count++
			}
		} else {
			entry.count = 1
			entry.windowStart = now
		}
	} else {
		saveRateLimiter.Store(req.UserID, &saveRateEntry{count: 1, windowStart: now})
	}
	saveRateLimiterMu.Unlock()

	if rateLimited {
		http.Error(w, "Too many save requests. Try again later.", http.StatusTooManyRequests)
		return
	}

	// Generate token
	b := make([]byte, 8)
	crand.Read(b)
	token := fmt.Sprintf("%x", b) // 16-char hex

	// Insert into Supabase
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	record := map[string]interface{}{
		"token":         token,
		"user_id":       req.UserID,
		"email":         req.Email,
		"role":          req.Role,
		"score":         req.Score,
		"analysis_json": req.AnalysisJSON,
	}

	jsonData, _ := json.Marshal(record)
	insertReq, err := http.NewRequestWithContext(r.Context(), "POST",
		supabaseURL+"/rest/v1/saved_results", bytes.NewReader(jsonData))
	if err != nil {
		http.Error(w, "Failed to save results", http.StatusInternalServerError)
		return
	}
	writeKey := getSupabaseWriteKey()
	insertReq.Header.Set("apikey", supabaseKey)
	insertReq.Header.Set("Authorization", "Bearer "+writeKey)
	insertReq.Header.Set("Content-Type", "application/json")
	insertReq.Header.Set("Prefer", "return=minimal")

	resp, err := sharedHTTPClient.Do(insertReq)
	if err != nil || resp.StatusCode >= 300 {
		if resp != nil {
			body, _ := io.ReadAll(resp.Body)
			log.Printf("[SAVE-RESULTS] Supabase insert failed (%d): %s", resp.StatusCode, string(body))
			resp.Body.Close()
		}
		http.Error(w, "Failed to save results", http.StatusInternalServerError)
		return
	}
	if resp.Body != nil {
		resp.Body.Close()
	}

	// Send email (async — don't block the response)
	go sendResultsEmail(req.Email, token, req.Role, req.Score)

	frontendURL := getFrontendURL(r)
	resultURL := fmt.Sprintf("%s/results/%s", frontendURL, token)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"token": token,
		"url":   resultURL,
	})
	log.Printf("[SAVE-RESULTS] Saved for %s (token: %s, email: %s)", req.UserID, token[:8], req.Email)
}

func (a *App) getSavedResultsHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	token := r.URL.Query().Get("token")
	if token == "" || len(token) != 16 {
		http.Error(w, "Invalid token", http.StatusBadRequest)
		return
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	fetchURL := fmt.Sprintf("%s/rest/v1/saved_results?token=eq.%s&select=analysis_json,role,score,created_at",
		supabaseURL, url.QueryEscape(token))

	fetchReq, _ := http.NewRequestWithContext(r.Context(), "GET", fetchURL, nil)
	writeKey := getSupabaseWriteKey()
	fetchReq.Header.Set("apikey", supabaseKey)
	fetchReq.Header.Set("Authorization", "Bearer "+writeKey)

	resp, err := sharedHTTPClient.Do(fetchReq)
	if err != nil {
		http.Error(w, "Failed to fetch results", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	var records []struct {
		AnalysisJSON json.RawMessage `json:"analysis_json"`
		Role         string          `json:"role"`
		Score        int             `json:"score"`
		CreatedAt    string          `json:"created_at"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&records); err != nil || len(records) == 0 {
		http.Error(w, "Results not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"analysis": records[0].AnalysisJSON,
		"role":     records[0].Role,
		"score":    records[0].Score,
		"saved_at": records[0].CreatedAt,
	})
}
