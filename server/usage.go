package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
)

func (a *App) usageHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	if r.Method == http.MethodGet {
		userID := r.URL.Query().Get("user_id")
		if userID == "" {
			http.Error(w, "Missing user_id", http.StatusBadRequest)
			return
		}

		url := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=*", supabaseURL, url.QueryEscape(userID))
		req, _ := http.NewRequest("GET", url, nil)
		req.Header.Set("apikey", supabaseKey)
		req.Header.Set("Authorization", "Bearer "+supabaseKey)

		resp, err := sharedHTTPClient.Do(req)
		if err != nil {
			log.Printf("Supabase GET error: %v", err)
			http.Error(w, "Supabase communication error", http.StatusInternalServerError)
			return
		}

		defer resp.Body.Close()
		bodyBytes, readErr := io.ReadAll(resp.Body)
		if readErr != nil {
			log.Printf("Supabase read error: %v", readErr)
			http.Error(w, "Supabase communication error", http.StatusInternalServerError)
			return
		}

		if resp.StatusCode >= 400 {
			log.Printf("Supabase GET error (%d): %s", resp.StatusCode, string(bodyBytes))
			http.Error(w, "Supabase communication error", http.StatusInternalServerError)
			return
		}

		var records []map[string]interface{}
		decodeErr := json.Unmarshal(bodyBytes, &records)
		if decodeErr != nil {
			log.Printf("Error decoding Supabase response: %v, raw: %s", decodeErr, string(bodyBytes))
		}

		result := UsageRecord{UserID: userID, UsageCount: 0, UsageLimit: 2, UnlockedByFeedback: false}
		if len(records) > 0 {
			rec := records[0]

			if c, ok := rec["usage_count"].(float64); ok {
				result.UsageCount = int(c)
			}
			if l, ok := rec["usage_limit"].(float64); ok && l > 0 {
				result.UsageLimit = int(l)
			}
			if u, ok := rec["unlocked_by_feedback"].(bool); ok {
				result.UnlockedByFeedback = u
			}
			if f, ok := rec["feedback"].(string); ok {
				result.Feedback = f
			}
			if n, ok := rec["name"].(string); ok {
				result.Name = n
			}
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(result)
		return
	}

	if r.Method == http.MethodPost {
		var uReq UsageRequest
		if err := json.NewDecoder(r.Body).Decode(&uReq); err != nil {
			http.Error(w, "Invalid request body", http.StatusBadRequest)
			return
		}

		if uReq.UserID == "" {
			http.Error(w, "Missing user_id", http.StatusBadRequest)
			return
		}

		// 1. Fetch current record using raw map to avoid null-field decode failures
		fetchURL := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=*", supabaseURL, url.QueryEscape(uReq.UserID))
		fReq, _ := http.NewRequest("GET", fetchURL, nil)
		fReq.Header.Set("apikey", supabaseKey)
		fReq.Header.Set("Authorization", "Bearer "+supabaseKey)

		fResp, err := sharedHTTPClient.Do(fReq)
		var current UsageRecord
		if err == nil {
			bodyBytes, _ := io.ReadAll(fResp.Body)
			fResp.Body.Close()
			var rawRecords []map[string]interface{}
			if json.Unmarshal(bodyBytes, &rawRecords) == nil && len(rawRecords) > 0 {
				rec := rawRecords[0]
				current.UserID = uReq.UserID
				if c, ok := rec["usage_count"].(float64); ok {
					current.UsageCount = int(c)
				}
				if l, ok := rec["usage_limit"].(float64); ok {
					current.UsageLimit = int(l)
				}
				if u, ok := rec["unlocked_by_feedback"].(bool); ok {
					current.UnlockedByFeedback = u
				}
				if f, ok := rec["feedback"].(string); ok {
					current.Feedback = f
				}
				if n, ok := rec["name"].(string); ok {
					current.Name = n
				}
				if lr, ok := rec["last_role"].(string); ok {
					current.LastRole = lr
				}
				if ls, ok := rec["last_score"].(float64); ok {
					v := int(ls)
					current.LastScore = &v
				}
				if la, ok := rec["last_alignment"].(string); ok {
					current.LastAlignment = la
				}
				log.Printf("[USAGE-POST] Fetched current record: count=%d, limit=%d", current.UsageCount, current.UsageLimit)
			}
		}

		// 2. Prepare update
		newRecord := current
		newRecord.UserID = uReq.UserID

		if newRecord.UsageLimit == 0 {
			newRecord.UsageLimit = 2
		}

		if uReq.Action == "feedback" {
			if !current.UnlockedByFeedback {
				newRecord.UsageLimit++
				newRecord.UnlockedByFeedback = true
			}
			if newRecord.Feedback == "" {
				newRecord.Feedback = uReq.FeedbackText
			} else if uReq.FeedbackText != "" {
				newRecord.Feedback = newRecord.Feedback + "\n---\n" + uReq.FeedbackText
			}
		} else {
			newRecord.UsageCount++
		}

		// 3. Upsert
		upsertURL := fmt.Sprintf("%s/rest/v1/usage_tracking", supabaseURL)
		body, _ := json.Marshal(newRecord)
		uReqPost, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
		upsertWriteKey := getSupabaseWriteKey()
		uReqPost.Header.Set("apikey", supabaseKey)
		uReqPost.Header.Set("Authorization", "Bearer "+upsertWriteKey)
		uReqPost.Header.Set("Content-Type", "application/json")
		uReqPost.Header.Set("Prefer", "resolution=merge-duplicates")

		respPost, err := sharedHTTPClient.Do(uReqPost)
		if err != nil || respPost.StatusCode >= 400 {
			status := 0
			if respPost != nil {
				status = respPost.StatusCode
				body, _ := io.ReadAll(respPost.Body)
				log.Printf("Supabase POST error (%d): %s", status, string(body))
			}
			http.Error(w, "Supabase update error", http.StatusInternalServerError)
			return
		}
		defer respPost.Body.Close()

		w.Header().Set("Content-Type", "application/json")
		if respPost.StatusCode >= 200 && respPost.StatusCode < 300 {
			json.NewEncoder(w).Encode(map[string]string{"status": "success"})
		} else {
			io.Copy(os.Stderr, respPost.Body)
			http.Error(w, "Failed to upsert to Supabase", http.StatusInternalServerError)
		}
		return
	}

	http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
}

func (a *App) waitlistHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Email  string `json:"email"`
		Source string `json:"source"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Email == "" {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}
	if req.Source == "" {
		req.Source = "landing"
	}

	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	body, _ := json.Marshal(map[string]string{
		"email":  req.Email,
		"source": req.Source,
	})

	insertReq, err := http.NewRequestWithContext(r.Context(), "POST",
		supabaseURL+"/rest/v1/waitlist", bytes.NewReader(body))
	if err != nil {
		http.Error(w, "Server error", http.StatusInternalServerError)
		return
	}
	insertReq.Header.Set("apikey", supabaseKey)
	insertReq.Header.Set("Authorization", "Bearer "+getSupabaseWriteKey())
	insertReq.Header.Set("Content-Type", "application/json")
	insertReq.Header.Set("Prefer", "resolution=merge-duplicates")

	resp, err := sharedHTTPClient.Do(insertReq)
	if err != nil {
		log.Printf("[WAITLIST] Supabase error: %v", err)
		http.Error(w, "Failed to save", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		respBody, _ := io.ReadAll(resp.Body)
		log.Printf("[WAITLIST] Supabase error (%d): %s", resp.StatusCode, string(respBody))
		// Still return success to the user (could be a duplicate)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
}
