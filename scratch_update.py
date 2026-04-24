import sys
import os

with open('server/main.go', 'r', encoding='utf-8') as f:
    content = f.read()

# Add updateUserRecord helper before processHandler
helper_code = '''
func updateUserRecord(supabaseURL, supabaseKey, userID string, updates map[string]interface{}) {
	if supabaseURL == "" || supabaseKey == "" || userID == "" {
		return
	}
	url := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s", supabaseURL, userID)
	body, _ := json.Marshal(updates)
	req, _ := http.NewRequest("PATCH", url, bytes.NewBuffer(body))
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+supabaseKey)
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{}
	resp, err := client.Do(req)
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

func (a *App) processHandler'''

content = content.replace('func (a *App) processHandler', helper_code)

# Add reading referred_by
content = content.replace('targetRole := r.FormValue("target_role")\n\tuserID := r.FormValue("user_id")', 'targetRole := r.FormValue("target_role")\n\tuserID := r.FormValue("user_id")\n\treferredBy := r.FormValue("referred_by")')

# Add Referral logic after [SUCCESS]
success_log = 'log.Printf("[SUCCESS] %s | %s | %s | %d | %s", name, maskedPhone, logRole, analysis.MatchScore, logAlignment)\n}'
referral_logic = '''log.Printf("[SUCCESS] %s | %s | %s | %d | %s", name, maskedPhone, logRole, analysis.MatchScore, logAlignment)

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

			// Referral System logic
			if referredBy != "" && !strings.HasPrefix(userID, referredBy) {
				urlUser := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=usage_count", supabaseURL, userID)
				reqU, _ := http.NewRequest("GET", urlUser, nil)
				reqU.Header.Set("apikey", supabaseKey)
				reqU.Header.Set("Authorization", "Bearer "+supabaseKey)
				client := &http.Client{}
				respU, err := client.Do(reqU)
				if err == nil && respU.StatusCode < 400 {
					var recs []map[string]interface{}
					json.NewDecoder(respU.Body).Decode(&recs)
					respU.Body.Close()
					if len(recs) > 0 {
						countStr := fmt.Sprintf("%v", recs[0]["usage_count"])
						if countStr == "0" || countStr == "1" {
							// update current user's referred_by
							updateUserRecord(supabaseURL, supabaseKey, userID, map[string]interface{}{
								"referred_by": referredBy,
							})
							
							// fetch referrer to increment
							urlRef := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=ilike.%s-*&select=user_id,usage_limit,referral_count", supabaseURL, referredBy)
							reqR, _ := http.NewRequest("GET", urlRef, nil)
							reqR.Header.Set("apikey", supabaseKey)
							reqR.Header.Set("Authorization", "Bearer "+supabaseKey)
							respR, err := client.Do(reqR)
							if err == nil && respR.StatusCode < 400 {
								var refRecs []map[string]interface{}
								json.NewDecoder(respR.Body).Decode(&refRecs)
								respR.Body.Close()
								if len(refRecs) > 0 {
									refID, _ := refRecs[0]["user_id"].(string)
									currLimit := 2
									if l, ok := refRecs[0]["usage_limit"].(float64); ok { currLimit = int(l) }
									currRef := 0
									if c, ok := refRecs[0]["referral_count"].(float64); ok { currRef = int(c) }
									updateUserRecord(supabaseURL, supabaseKey, refID, map[string]interface{}{
										"usage_limit":    currLimit + 2,
										"referral_count": currRef + 1,
									})
								}
							}
						}
					}
				}
			}
		}
	}
}'''

content = content.replace(success_log, referral_logic)

with open('server/main.go', 'w', encoding='utf-8') as f:
    f.write(content)
