package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
	"unicode"
)

// processSemaphore limits concurrent /process requests to prevent OOM on Render.
var processSemaphore = make(chan struct{}, 20)

func (a *App) checkUsageLimit(ctx context.Context, userID string) (bool, error) {
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	if supabaseURL == "" || supabaseKey == "" || userID == "" {
		return false, nil // If Supabase not configured, allow through
	}

	url := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=usage_count,usage_limit",
		supabaseURL, url.QueryEscape(userID))

	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return false, err
	}
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+supabaseKey)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return false, err
	}
	defer resp.Body.Close()

	var records []map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&records); err != nil {
		return false, err
	}

	if len(records) == 0 {
		return false, nil // New user, allow through
	}

	var usageCount, usageLimit int
	if c, ok := records[0]["usage_count"].(float64); ok {
		usageCount = int(c)
	}
	if l, ok := records[0]["usage_limit"].(float64); ok && l > 0 {
		usageLimit = int(l)
	}
	if usageLimit == 0 {
		usageLimit = 2 // Default limit for old records
	}

	return usageCount >= usageLimit, nil
}

func updateUserRecord(supabaseURL, supabaseKey, userID string, updates map[string]interface{}) {
	if supabaseURL == "" || supabaseKey == "" || userID == "" {
		return
	}
	url := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s", supabaseURL, url.QueryEscape(userID))
	body, _ := json.Marshal(updates)
	req, _ := http.NewRequest("PATCH", url, bytes.NewBuffer(body))
	writeKey := getSupabaseWriteKey()
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+writeKey)
	req.Header.Set("Content-Type", "application/json")
	resp, err := sharedHTTPClient.Do(req)
	if err != nil {
		log.Printf("[SUPABASE-PATCH] Failed to update user %s: %v", userID, err)
	} else {
		defer resp.Body.Close()
		if resp.StatusCode >= 400 {
			errBody, _ := io.ReadAll(resp.Body)
			log.Printf("[SUPABASE-PATCH] Error %d updating user %s: %s", resp.StatusCode, userID, string(errBody))
		}
	}
}

func (a *App) processHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Only POST method is allowed", http.StatusMethodNotAllowed)
		return
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	// Rate Limiting via Supabase
	clientIP := getClientIP(r)
	if supabaseURL != "" && supabaseKey != "" {
		rlURL := fmt.Sprintf("%s/rest/v1/ip_rate_limits?ip=eq.%s&select=*", supabaseURL, url.QueryEscape(clientIP))
		req, _ := http.NewRequest("GET", rlURL, nil)
		req.Header.Set("apikey", supabaseKey)
		req.Header.Set("Authorization", "Bearer "+supabaseKey)
		resp, err := sharedHTTPClient.Do(req)

		var records []map[string]interface{}
		if err == nil && resp.StatusCode == 200 {
			json.NewDecoder(resp.Body).Decode(&records)
		}
		if resp != nil {
			resp.Body.Close()
		}

		currentCount := 0
		if len(records) > 0 {
			if count, ok := records[0]["request_count"].(float64); ok {
				currentCount = int(count)
			}
			if lastReq, ok := records[0]["last_request_at"].(string); ok {
				if parsedTime, err := time.Parse(time.RFC3339, lastReq); err == nil && time.Since(parsedTime) > 24*time.Hour {
					currentCount = 0
				}
			}
		}

		if currentCount >= 100 {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			json.NewEncoder(w).Encode(map[string]string{
				"error":   "free_limit_reached",
				"message": "Too many requests from this IP. Please try again in 24 hours.",
			})
			return
		}

		// Upsert the count
		upsertURL := fmt.Sprintf("%s/rest/v1/ip_rate_limits", supabaseURL)
		data := map[string]interface{}{
			"ip":            clientIP,
			"request_count": currentCount + 1,
		}
		if currentCount == 0 {
			data["last_request_at"] = time.Now().Format(time.RFC3339)
		}
		body, _ := json.Marshal(data)
		upReq, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
		upReq.Header.Set("apikey", supabaseKey)
		upReq.Header.Set("Authorization", "Bearer "+getSupabaseWriteKey())
		upReq.Header.Set("Content-Type", "application/json")
		upReq.Header.Set("Prefer", "resolution=merge-duplicates")
		sharedHTTPClient.Do(upReq)
	}

	userID := r.FormValue("user_id")
	referredBy := r.FormValue("referred_by")
	if userID != "" {
		limited, err := a.checkUsageLimit(r.Context(), userID)
		if err != nil {
			log.Printf("[USAGE-CHECK] Supabase check failed for %s: %v — allowing through", userID, err)
		} else if limited {
			// Send SSE error since we're in streaming mode
			w.Header().Set("Content-Type", "text/event-stream")
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set("Connection", "keep-alive")
			flusher, ok := w.(http.Flusher)
			if ok {
				sendSSE(w, flusher, "error", map[string]string{
					"error":   "free_limit_reached",
					"message": "You have used your free CV optimizations.",
				})
			}
			return
		}

	}

	// Parse multipart form
	// SCALE-1: Acquire semaphore slot to limit concurrent requests
	select {
	case processSemaphore <- struct{}{}:
		defer func() { <-processSemaphore }()
	case <-time.After(30 * time.Second):
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusServiceUnavailable)
		json.NewEncoder(w).Encode(map[string]string{
			"error":   "server_busy",
			"message": "Server is currently processing many requests. Please try again in a moment.",
		})
		return
	}

	err := r.ParseMultipartForm(5 << 20) // 5 MB limit (reduced from 10MB)
	if err != nil {
		http.Error(w, "Failed to parse multipart form", http.StatusBadRequest)
		return
	}

	// Capture the Job Description and Target Role from the form
	jobDescription := r.FormValue("job_description")
	targetRole := r.FormValue("target_role")

	var extractedText string
	var mimeType string
	var buf []byte

	// Check for raw CV text first (paste-text mode), otherwise use PDF file
	cvText := r.FormValue("cv_text")
	if strings.TrimSpace(cvText) != "" {
		log.Println("[INPUT] Using pasted CV text (raw text mode)")
		extractedText = cvText
	} else {
		file, header, err := r.FormFile("file")
		if err != nil {
			http.Error(w, "Missing 'file' or 'cv_text' field in form", http.StatusBadRequest)
			return
		}
		defer file.Close()

		// Read the entire upload into memory
		buf, err = io.ReadAll(file)
		if err != nil {
			http.Error(w, "Error reading file", http.StatusInternalServerError)
			return
		}

		mimeType = "application/octet-stream"
		filenameLower := strings.ToLower(header.Filename)
		if strings.HasSuffix(filenameLower, ".pdf") {
			mimeType = "application/pdf"
		} else if strings.HasSuffix(filenameLower, ".docx") {
			mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
		}

		// Extract text locally from PDF or DOCX
		if mimeType == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" {
			log.Printf("[DOCX-PREPROCESS] Extracting text from DOCX locally")
			extractedText, err = extractDocxText(buf)
			if err != nil {
				log.Printf("[DOCX-PREPROCESS] Local extraction failed: %v", err)
			}
		} else if mimeType == "application/pdf" {
			log.Printf("[PDF-PREPROCESS] Extracting text from PDF locally")
			extractedText, err = extractTextFallback(buf)
			if err != nil {
				log.Printf("[PDF-PREPROCESS] Local extraction failed: %v", err)
			}
		} else {
			extractedText = string(buf)
		}

		if strings.TrimSpace(extractedText) == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{
				"error":   "unreadable_cv",
				"message": "We could not extract text from this document. If this is a scanned PDF or image, please paste your CV text directly.",
			})
			return
		}
	}

	if strings.TrimSpace(cvText) != "" {
		log.Printf("[INPUT] Using pasted CV text")
	} else {
		log.Printf("[INPUT] Using extracted document text (length: %d)", len(extractedText))
	}

	// Quality Check (only for text-based path)
	if len(buf) == 0 || extractedText != "" {
		trimmedText := strings.TrimSpace(extractedText)
		isReadable := true
		if len(trimmedText) < 200 {
			isReadable = false
		} else {
			alnumCount := 0
			nonSpaceCount := 0
			for _, r := range trimmedText {
				if !unicode.IsSpace(r) {
					nonSpaceCount++
					if unicode.IsLetter(r) || unicode.IsDigit(r) {
						alnumCount++
					}
				}
			}
			if nonSpaceCount > 0 && float64(alnumCount)/float64(nonSpaceCount) < 0.4 {
				isReadable = false
			}
		}

		if !isReadable {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{
				"error":   "unreadable_cv",
				"message": "We could not fully read your CV. This usually happens with scanned images or complex layouts.",
			})
			return
		}
	}

	// Establish SSE Stream
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "Streaming not supported", http.StatusInternalServerError)
		return
	}

	// --- CACHE CHECK ---
	var hashKey string
	if supabaseURL != "" && supabaseKey != "" {
		hashInput := fmt.Sprintf("%x_%s_%s", sha256.Sum256([]byte(extractedText)), jobDescription, targetRole)
		hashKey = fmt.Sprintf("%x", sha256.Sum256([]byte(hashInput)))

		cacheURL := fmt.Sprintf("%s/rest/v1/analysis_cache?hash_key=eq.%s&select=*", supabaseURL, url.QueryEscape(hashKey))
		req, _ := http.NewRequest("GET", cacheURL, nil)
		req.Header.Set("apikey", supabaseKey)
		req.Header.Set("Authorization", "Bearer "+supabaseKey)
		resp, err := sharedHTTPClient.Do(req)

		var cachedRecords []map[string]interface{}
		if err == nil && resp.StatusCode == 200 {
			json.NewDecoder(resp.Body).Decode(&cachedRecords)
		}
		if resp != nil {
			resp.Body.Close()
		}

		if len(cachedRecords) > 0 {
			if createdStr, ok := cachedRecords[0]["created_at"].(string); ok {
				if parsed, err := time.Parse(time.RFC3339, createdStr); err == nil && time.Since(parsed) < 24*time.Hour {
					if responseJSON, ok := cachedRecords[0]["response_json"]; ok {
						jsonBytes, _ := json.Marshal(responseJSON)
						var cachedAnalysis AnalysisResponse
						if json.Unmarshal(jsonBytes, &cachedAnalysis) == nil {
							if !cachedAnalysis.Degraded && cachedAnalysis.MatchScore > 0 && len(cachedAnalysis.ImprovedBulletPoints) > 0 {
								log.Printf("[CACHE HIT] Found valid cached analysis for hash %s", hashKey)
								sendSSE(w, flusher, "phase1_complete", map[string]interface{}{
									"cv_facts": cachedAnalysis.CVFacts,
								})
								sendSSE(w, flusher, "phase2_complete", cachedAnalysis)
								sendSSE(w, flusher, "done", map[string]bool{"complete": true})
								return
							}
							log.Printf("[CACHE BYPASS] Found degraded/incomplete cached analysis for hash %s — running fresh pipeline", hashKey)
						}
					}
				}
			}
		}
	}
	// --- END CACHE CHECK ---

	// Keep-alive heartbeat to prevent timeouts (Render/Vercel)
	// Uses sseWriteMu to avoid data races with sendSSE on the same ResponseWriter.
	stopHeartbeat := make(chan bool)
	go func() {
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				sseWriteMu.Lock()
				_, err := fmt.Fprintf(w, ": keep-alive\n\n")
				if err == nil {
					flusher.Flush()
				}
				sseWriteMu.Unlock()
				if err != nil {
					return // Client disconnected
				}
			case <-stopHeartbeat:
				return
			case <-r.Context().Done():
				return
			}
		}
	}()
	defer close(stopHeartbeat)

	// Call Groq LLM for analysis (streams Phase 1 internally)
	analysis, err := a.analyzeCV(r.Context(), extractedText, jobDescription, targetRole, w, flusher)
	if err != nil {
		log.Printf("AI analysis failed: %v", err)
		sendSSE(w, flusher, "error", map[string]string{
			"message": "Failed to process CV. Please try again.",
		})
		return
	}

	// SSE: Stream Final Phase 2 Results
	sendSSE(w, flusher, "phase2_complete", analysis)

	// Save to cache (ONLY IF VALID AND NOT DEGRADED)
	if supabaseURL != "" && supabaseKey != "" && hashKey != "" && !analysis.Degraded && analysis.MatchScore > 0 && len(analysis.ImprovedBulletPoints) > 0 {
		upsertURL := fmt.Sprintf("%s/rest/v1/analysis_cache", supabaseURL)
		data := map[string]interface{}{
			"hash_key":      hashKey,
			"response_json": analysis,
		}
		body, _ := json.Marshal(data)
		upReq, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
		upReq.Header.Set("apikey", supabaseKey)
		upReq.Header.Set("Authorization", "Bearer "+getSupabaseWriteKey())
		upReq.Header.Set("Content-Type", "application/json")
		upReq.Header.Set("Prefer", "resolution=merge-duplicates")
		sharedHTTPClient.Do(upReq)
	}

	// SSE: Signal Completion
	sendSSE(w, flusher, "done", map[string]bool{"complete": true})

	// Save results to Supabase usage record (only if non-degraded)
	if userID != "" && !analysis.Degraded && analysis.MatchScore > 0 {
		supabaseURL := os.Getenv("SUPABASE_URL")
		supabaseKey := os.Getenv("SUPABASE_KEY")
		if supabaseURL != "" && supabaseKey != "" {
			upsertURL := fmt.Sprintf("%s/rest/v1/usage_tracking", supabaseURL)
			data := map[string]interface{}{
				"user_id":        userID,
				"name":           analysis.CVFacts.Contact.Name,
				"last_role":      targetRole,
				"last_score":     analysis.MatchScore,
				"last_alignment": analysis.Strategy.Alignment,
			}
			body, _ := json.Marshal(data)
			req, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
			req.Header.Set("apikey", supabaseKey)
			req.Header.Set("Authorization", "Bearer "+getSupabaseWriteKey())
			req.Header.Set("Content-Type", "application/json")
			sharedHTTPClient.Do(req)
		}
	}

	// Logging Candidate Details
	name := analysis.CVFacts.Contact.Name
	if name == "" {
		name = "Unknown"
	}
	phone := analysis.CVFacts.Contact.Phone
	maskedPhone := "Unavailable"
	if len(phone) > 8 {
		maskedPhone = phone[:6] + "****" + phone[len(phone)-3:]
	} else if phone != "" {
		maskedPhone = "****" + phone[len(phone)-1:]
	}

	logRole := targetRole
	if logRole == "" {
		logRole = "unspecified"
	}
	logAlignment := analysis.Strategy.Alignment
	if logAlignment == "" {
		logAlignment = "N/A"
	}

	log.Printf("[SUCCESS] %s | %s | %s | %d | %s", name, maskedPhone, logRole, analysis.MatchScore, logAlignment)

	// User Data Persistence & Referral System
	if userID != "" {
		supabaseURL := os.Getenv("SUPABASE_URL")
		supabaseKey := os.Getenv("SUPABASE_KEY")
		if supabaseURL != "" && supabaseKey != "" {
			// Persist extracted data
			updates := map[string]interface{}{
				"name":           name,
				"last_role":      targetRole,
				"last_score":     analysis.MatchScore,
				"last_alignment": analysis.Strategy.Alignment,
			}
			updateUserRecord(supabaseURL, supabaseKey, userID, updates)

			// Referral System logic (Consolidated RPC)
			if referredBy != "" && !strings.HasPrefix(userID, referredBy) {
				rpcURL := fmt.Sprintf("%s/rest/v1/rpc/apply_referral_full", supabaseURL)
				rpcData := map[string]string{
					"p_user_id":     userID,
					"p_referred_by": referredBy,
				}
				rpcBody, _ := json.Marshal(rpcData)
				rpcReq, _ := http.NewRequest("POST", rpcURL, bytes.NewBuffer(rpcBody))
				rpcReq.Header.Set("apikey", supabaseKey)
				rpcReq.Header.Set("Authorization", "Bearer "+getSupabaseWriteKey())
				rpcReq.Header.Set("Content-Type", "application/json")

				// Fire and forget in a goroutine
				go func() {
					resp, err := sharedHTTPClient.Do(rpcReq)
					if err != nil {
						log.Printf("[REFERRAL] RPC failed for user %s: %v", userID, err)
						return
					}
					defer resp.Body.Close()

					if resp.StatusCode >= 400 {
						body, _ := io.ReadAll(resp.Body)
						log.Printf("[REFERRAL] RPC error (%d): %s", resp.StatusCode, string(body))
					}
				}()
			}
		}
	}
}
