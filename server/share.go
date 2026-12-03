package main

import (
	"bytes"
	crand "crypto/rand"
	"encoding/json"
	"fmt"
	"image/color"
	"image/jpeg"
	"log"
	"math"
	mrand "math/rand"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/fogleman/gg"
)

func (a *App) shareHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method == http.MethodPost {
		var req struct {
			Score           int    `json:"score"`
			Role            string `json:"role"`
			Status          string `json:"status"`
			Alignment       string `json:"alignment"`
			ATSScore        int    `json:"ats_score"`
			KeywordsMatched int    `json:"keywords_matched"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid body", http.StatusBadRequest)
			return
		}

		// Generate 8-character ID using crypto/rand (crand)
		b := make([]byte, 4)
		crand.Read(b)
		id := fmt.Sprintf("%x", b)

		// Insert into Supabase
		supabaseURL := os.Getenv("SUPABASE_URL")
		supabaseKey := os.Getenv("SUPABASE_KEY")

		record := map[string]interface{}{
			"id":               id,
			"score":            req.Score,
			"role":             req.Role,
			"status":           req.Status,
			"alignment":        req.Alignment,
			"ats_score":        req.ATSScore,
			"keywords_matched": req.KeywordsMatched,
		}

		jsonData, _ := json.Marshal(record)
		insertReq, err := http.NewRequestWithContext(r.Context(), "POST",
			supabaseURL+"/rest/v1/share_records", bytes.NewReader(jsonData))
		if err != nil {
			http.Error(w, "Failed to create share", http.StatusInternalServerError)
			return
		}
		writeKey := getSupabaseWriteKey()
		insertReq.Header.Set("apikey", supabaseKey)
		insertReq.Header.Set("Authorization", "Bearer "+writeKey)
		insertReq.Header.Set("Content-Type", "application/json")
		insertReq.Header.Set("Prefer", "return=minimal")

		resp, err := sharedHTTPClient.Do(insertReq)
		if err != nil || resp.StatusCode >= 300 {
			log.Printf("[SHARE] Supabase insert failed: %v", err)
			http.Error(w, "Failed to create share", http.StatusInternalServerError)
			return
		}
		defer resp.Body.Close()

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{
			"id":  id,
			"url": "/share/" + id,
		})
		return
	}

	if r.Method == http.MethodGet {
		id := r.URL.Query().Get("id")
		if id == "" {
			http.Error(w, "Missing id", http.StatusBadRequest)
			return
		}

		supabaseURL := os.Getenv("SUPABASE_URL")
		supabaseKey := os.Getenv("SUPABASE_KEY")

		url := fmt.Sprintf("%s/rest/v1/share_records?id=eq.%s&select=*", supabaseURL, url.QueryEscape(id))
		fetchReq, err := http.NewRequestWithContext(r.Context(), "GET", url, nil)
		if err != nil {
			http.Error(w, "Failed to fetch share", http.StatusInternalServerError)
			return
		}
		fetchReq.Header.Set("apikey", supabaseKey)
		fetchReq.Header.Set("Authorization", "Bearer "+supabaseKey)

		resp, err := sharedHTTPClient.Do(fetchReq)
		if err != nil {
			http.Error(w, "Failed to fetch share", http.StatusInternalServerError)
			return
		}
		defer resp.Body.Close()

		var records []ShareRecord
		if err := json.NewDecoder(resp.Body).Decode(&records); err != nil {
			http.Error(w, "Failed to parse share", http.StatusInternalServerError)
			return
		}

		if len(records) == 0 {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusNotFound)
			json.NewEncoder(w).Encode(map[string]string{"error": "not_found"})
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(records[0])
		return
	}

	http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
}

func (a *App) shareImageHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.URL.Query().Get("download") == "true" {
		w.Header().Set("Content-Disposition", "attachment; filename=\"NextRole_NG_Score.png\"")
	}

	id := r.URL.Query().Get("id")
	if id == "" {
		a.renderGenericShareImage(w)
		return
	}

	// Fetch share record from Supabase
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	url := fmt.Sprintf("%s/rest/v1/share_records?id=eq.%s&select=*", supabaseURL, url.QueryEscape(id))
	fetchReq, err := http.NewRequestWithContext(r.Context(), "GET", url, nil)
	if err != nil {
		a.renderGenericShareImage(w)
		return
	}
	fetchReq.Header.Set("apikey", supabaseKey)
	fetchReq.Header.Set("Authorization", "Bearer "+supabaseKey)

	resp, err := sharedHTTPClient.Do(fetchReq)
	if err != nil {
		a.renderGenericShareImage(w)
		return
	}
	defer resp.Body.Close()

	var records []ShareRecord
	if err := json.NewDecoder(resp.Body).Decode(&records); err != nil || len(records) == 0 {
		a.renderGenericShareImage(w)
		return
	}

	rec := records[0]
	a.renderScoreCard(w, rec.Score, rec.Status, rec.Role, rec.Alignment, rec.ATSScore, rec.KeywordsMatched)
}

func (a *App) shareRedirectHandler(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, "/v/")
	if id == "" {
		id = r.URL.Query().Get("id")
	}

	if id == "" {
		http.Redirect(w, r, "https://www.nextroleng.tech", http.StatusFound)
		return
	}

	// Fetch share record from Supabase
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	url := fmt.Sprintf("%s/rest/v1/share_records?id=eq.%s&select=*", supabaseURL, url.QueryEscape(id))
	fetchReq, err := http.NewRequestWithContext(r.Context(), "GET", url, nil)
	if err != nil {
		http.Redirect(w, r, fmt.Sprintf("%s/share/%s", getFrontendURL(r), id), http.StatusFound)
		return
	}
	fetchReq.Header.Set("apikey", supabaseKey)
	fetchReq.Header.Set("Authorization", "Bearer "+supabaseKey)

	resp, err := sharedHTTPClient.Do(fetchReq)
	if err != nil {
		http.Redirect(w, r, fmt.Sprintf("%s/share/%s", getFrontendURL(r), id), http.StatusFound)
		return
	}
	defer resp.Body.Close()

	var records []ShareRecord
	if err := json.NewDecoder(resp.Body).Decode(&records); err != nil || len(records) == 0 {
		http.Redirect(w, r, fmt.Sprintf("%s/share/%s", getFrontendURL(r), id), http.StatusFound)
		return
	}

	rec := records[0]
	frontendURL := getFrontendURL(r)

	apiBaseURL := os.Getenv("API_BASE_URL")
	if apiBaseURL == "" {
		scheme := "https"
		if r.TLS == nil && r.Header.Get("X-Forwarded-Proto") != "https" {
			scheme = "http"
		}
		apiBaseURL = fmt.Sprintf("%s://%s", scheme, r.Host)
	}

	w.Header().Set("Content-Type", "text/html")
	fmt.Fprintf(w, `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>NextRole NG | I scored %d%%</title>
    <meta property="og:title" content="I scored %d%% on NextRole NG">
    <meta property="og:description" content="%s match for %s roles. ATS Score: %d%% | Keywords: %d. Optimized for the Nigerian job market.">
    <meta property="og:image" content="%s/share-image?id=%s">
    <meta property="og:image:secure_url" content="%s/share-image?id=%s">
    <meta property="og:image:type" content="image/jpeg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">
    <meta property="og:url" content="%s/v/%s">
    
    <!-- Redirect to the actual app -->
    <meta http-equiv="refresh" content="0; url=%s/share/%s">
    <script>window.location.href = "%s/share/%s";</script>
</head>
<body style="background: #1a1a2e; color: white; font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;">
    <div style="text-align: center;">
        <h2 style="color: #00d4aa;">NextRole NG</h2>
        <p>Redirecting to your score card...</p>
    </div>
</body>
</html>`, rec.Score, rec.Score, rec.Alignment, rec.Role, rec.ATSScore, rec.KeywordsMatched, apiBaseURL, id, apiBaseURL, id, apiBaseURL, id, frontendURL, id, frontendURL, id)
}

func (a *App) renderScoreCard(w http.ResponseWriter, score int, status, role, alignment string, atsScore, keywords int) {
	const W, H = 1200, 630
	dc := gg.NewContext(W, H)

	// Background gradient (Dark Charcoal - matching #0F1115)
	dc.SetColor(color.NRGBA{15, 17, 21, 255})
	dc.Clear()

	// Subtle premium grid
	dc.SetLineWidth(1)
	for i := 0; i < W; i += 60 {
		dc.SetColor(color.NRGBA{255, 255, 255, 15})
		dc.DrawLine(float64(i), 0, float64(i), float64(H))
		dc.Stroke()
	}
	for i := 0; i < H; i += 60 {
		dc.SetColor(color.NRGBA{255, 255, 255, 15})
		dc.DrawLine(0, float64(i), float64(W), float64(i))
		dc.Stroke()
	}

	tealColor := color.NRGBA{0, 212, 170, 255}
	accentColor := color.NRGBA{20, 184, 166, 255}

	// Decorative glow behind score
	dc.SetColor(color.NRGBA{0, 212, 170, 15})
	dc.DrawCircle(W/2, H/2-40, 200)
	dc.Fill()

	// Top Bar: Branding
	dc.SetColor(accentColor)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 32); err != nil {
		dc.LoadFontFace("", 32)
	}

	startX := float64(60)
	dc.DrawStringAnchored("NR", startX, 60, 0, 0.5)
	nrWidth, _ := dc.MeasureString("NR")

	dc.SetColor(color.White)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 24); err != nil {
		dc.LoadFontFace("", 24)
	}
	nextRoleX := startX + nrWidth + 10
	dc.DrawStringAnchored("NextRole", nextRoleX, 60, 0, 0.5)
	nr2Width, _ := dc.MeasureString("NextRole")

	dc.SetColor(accentColor)
	ngX := nextRoleX + nr2Width + 5
	dc.DrawStringAnchored("NG", ngX, 60, 0, 0.5)

	// Main Score Gauge
	dc.SetColor(color.NRGBA{255, 255, 255, 20})
	dc.DrawArc(W/2, H/2-40, 140, 0, 2*math.Pi)
	dc.SetLineWidth(16)
	dc.Stroke()

	scoreRatio := float64(score) / 100.0
	dc.SetColor(tealColor)
	dc.SetLineWidth(16)
	dc.DrawArc(W/2, H/2-40, 140, -math.Pi/2, -math.Pi/2+scoreRatio*2*math.Pi)
	dc.Stroke()

	// Score Text
	dc.SetColor(color.White)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Black.ttf", 130); err != nil {
		dc.LoadFontFace("", 130)
	}
	dc.DrawStringAnchored(fmt.Sprintf("%d%%", score), W/2, H/2-40, 0.5, 0.5)

	// Secondary Stats (ATS & Keywords)
	drawStatBadge := func(x, y float64, label, value string, subValue string) {
		dc.SetColor(color.NRGBA{26, 29, 36, 215}) // closer to #1A1D24
		dc.DrawRoundedRectangle(x-90, y-45, 180, 90, 12)
		dc.Fill()

		dc.SetColor(color.NRGBA{255, 255, 255, 80})
		if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 14); err != nil {
			dc.LoadFontFace("", 14)
		}
		dc.DrawStringAnchored(strings.ToUpper(label), x, y-20, 0.5, 0.5)

		dc.SetColor(color.White)
		if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 32); err != nil {
			dc.LoadFontFace("", 32)
		}
		dc.DrawStringAnchored(value, x, y+10, 0.5, 0.5)

		if subValue != "" {
			dc.SetColor(accentColor)
			if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12); err != nil {
				dc.LoadFontFace("", 12)
			}
			dc.DrawStringAnchored(subValue, x, y+30, 0.5, 0.5)
		}
	}

	drawStatBadge(W/2-280, H/2-40, "ATS Score", fmt.Sprintf("%d%%", atsScore), "Readability")
	drawStatBadge(W/2+280, H/2-40, "Keywords", fmt.Sprintf("%d", keywords), "Matches")

	// Status & Role Info
	dc.SetColor(accentColor)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22); err != nil {
		dc.LoadFontFace("", 22)
	}
	statusLabel := strings.ToUpper(status)
	if statusLabel == "" {
		statusLabel = strings.ToUpper(alignment)
	}
	dc.DrawStringAnchored(statusLabel, W/2, H/2+180, 0.5, 0.5)

	dc.SetColor(color.NRGBA{255, 255, 255, 120})
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18); err != nil {
		dc.LoadFontFace("", 18)
	}
	dc.DrawStringAnchored(role, W/2, H/2+215, 0.5, 0.5)

	// Footer
	dc.SetColor(color.NRGBA{255, 255, 255, 80})
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16); err != nil {
		dc.LoadFontFace("", 16)
	}
	dc.DrawStringAnchored("www.nextroleng.tech", 60, H-50, 0, 0.5)
	dc.DrawStringAnchored("Powered by Groq AI • Made for Nigeria", W-60, H-50, 1, 0.5)

	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", "public, max-age=86400")
	jpeg.Encode(w, dc.Image(), &jpeg.Options{Quality: 80})
}

func (a *App) renderGenericShareImage(w http.ResponseWriter) {
	const W, H = 1200, 630
	dc := gg.NewContext(W, H)

	// Background: Dark Deep Navy -> #0F1115
	dc.SetColor(color.NRGBA{15, 17, 21, 255})
	dc.Clear()

	// Abstract premium background elements
	dc.SetColor(color.NRGBA{0, 212, 170, 5})
	for i := 0; i < 10; i++ {
		dc.DrawCircle(float64(mrand.Intn(W)), float64(mrand.Intn(H)), float64(mrand.Intn(300)))
		dc.Fill()
	}

	accentColor := color.NRGBA{0, 212, 170, 255}

	// Center Branding
	dc.SetColor(color.White)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 80); err != nil {
		dc.LoadFontFace("", 80)
	}

	mainText := "NextRole"
	w1, _ := dc.MeasureString(mainText)

	dc.DrawStringAnchored(mainText, W/2-50, H/2-40, 0.5, 0.5)

	dc.SetColor(accentColor)
	dc.DrawStringAnchored("NG", W/2-50+(w1/2)+60, H/2-40, 0.5, 0.5)

	dc.SetColor(color.NRGBA{255, 255, 255, 120})
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 28); err != nil {
		dc.LoadFontFace("", 28)
	}
	dc.DrawStringAnchored("AI-Powered CV Optimization for Nigeria", W/2, H/2+40, 0.5, 0.5)

	// Feature line
	dc.SetColor(color.NRGBA{255, 255, 255, 40})
	dc.SetLineWidth(2)
	dc.DrawLine(W/2-300, H/2+100, W/2+300, H/2+100)
	dc.Stroke()

	// Bottom URL
	dc.SetColor(accentColor)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18); err != nil {
		dc.LoadFontFace("", 18)
	}
	dc.DrawStringAnchored("www.nextroleng.tech", W/2, H-80, 0.5, 0.5)

	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", "public, max-age=86400")
	jpeg.Encode(w, dc.Image(), &jpeg.Options{Quality: 80})
}

func cleanupOldShares() {
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")
	if supabaseURL == "" || supabaseKey == "" {
		return
	}

	// Calculate 7 days ago in RFC3339
	cutoff := time.Now().AddDate(0, 0, -7).Format(time.RFC3339)
	params := url.Values{}
	params.Set("created_at", "lt."+cutoff)
	deleteURL := supabaseURL + "/rest/v1/share_records?" + params.Encode()

	req, err := http.NewRequest("DELETE", deleteURL, nil)
	if err != nil {
		return
	}
	req.Header.Set("apikey", supabaseKey)
	req.Header.Set("Authorization", "Bearer "+supabaseKey)

	resp, err := sharedHTTPClient.Do(req)
	if err != nil {
		log.Printf("[CLEANUP] Share records cleanup failed: %v", err)
		return
	}
	defer resp.Body.Close()
	log.Printf("[CLEANUP] Old share records potentially deleted (Status: %d)", resp.StatusCode)
}
