package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/dslipak/pdf"
	"github.com/google/generative-ai-go/genai"
	"github.com/joho/godotenv"
	"google.golang.org/api/option"
)

const GeminiModel = "gemini-3-flash-preview"
const PipelineVersion = "v2.2-retry"

const SystemInstruction = `You are a Senior Nigerian HR Consultant and Executive Career Coach. 
Your expertise lies in optimizing CVs for both Applicant Tracking Systems (ATS) and human recruiters in the Nigerian corporate sector.
Your goal is to provide high-precision tailoring that highlights candidate impact using the APR (Action + Project + Result) framework.
Always be professional, honest, and strict about formatting and word counts.`

type ImprovedBullet struct {
	Role   string `json:"role"`
	Bullet string `json:"bullet"`
}

type CVContact struct {
	Name      string `json:"name"`
	Title     string `json:"title"`
	Location  string `json:"location"`
	Phone     string `json:"phone"`
	Email     string `json:"email"`
	Portfolio string `json:"portfolio"`
	LinkedIn  string `json:"linkedin"`
}

type RiskFlag struct {
	Issue    string `json:"issue"`
	Severity string `json:"severity"`
}

type AnalysisResponse struct {
	IsCV                 bool             `json:"is_cv"`
	MatchScore           int              `json:"match_score"`
	ATSReadabilityScore  int              `json:"ats_readability_score"`
	MatchedKeywords      []string         `json:"matched_keywords"`
	MissingKeywords      []string         `json:"missing_keywords"`
	CandidateStatus      string           `json:"candidate_status"`
	Strategy             Strategy         `json:"strategy"`
	ImprovedBulletPoints []ImprovedBullet `json:"improved_bullet_points"`
	TailoredSummary      string           `json:"tailored_summary"`
	HonestAdvice         string           `json:"honest_advice"`
	CVFacts              CVFacts          `json:"cv_facts"`
}

type Strategy struct {
	TargetPositioning     string     `json:"target_positioning"`
	NarrativeAngle        string     `json:"narrative_angle"`
	SeniorityLevel        string     `json:"seniority_level"`
	MarketTier            string     `json:"market_tier"`
	KeyStrengths          []string   `json:"key_strengths"`
	WeakAreas             []string   `json:"weak_areas"`
	RiskFlags             []RiskFlag `json:"risk_flags"`
	RepositioningStrategy string     `json:"repositioning_strategy"`
	BulletFocus           string     `json:"bullet_focus"`
	ATSStrategy           string     `json:"ats_strategy"`
	ConfidenceScore       int        `json:"confidence_score"`
	Alignment             string     `json:"alignment"`
	RecommendedAction     string     `json:"recommended_action"`
}

type CVRole struct {
	Title           string   `json:"title"`
	Company         string   `json:"company"`
	Duration        string   `json:"duration"`
	OriginalBullets []string `json:"original_bullets"`
}

type Education struct {
	Institution string   `json:"institution"`
	Degree      string   `json:"degree"`
	StartDate   string   `json:"start_date"`
	EndDate     string   `json:"end_date"`
	Grade       string   `json:"grade"`
	Coursework  []string `json:"coursework"`
}

type Project struct {
	Name        string   `json:"name"`
	Description string   `json:"description"`
	TechStack   []string `json:"tech_stack"`
	Link        string   `json:"link"`
}

type CVFacts struct {
	Contact        CVContact     `json:"contact"`
	Roles          []CVRole      `json:"roles"`
	Achievements   []string      `json:"achievements"`
	Tools          []string      `json:"tools"`
	Numbers        []interface{} `json:"numbers"` // Using interface{} to handle Gemini numeric returns
	Education      []Education   `json:"education"`
	Certifications []string      `json:"certifications"`
	Projects       []Project     `json:"projects"`
}

type Phase1Result struct {
	CVFacts
	IsCV                bool     `json:"is_cv"`
	MissingKeywords     []string `json:"missing_keywords"`
	MatchedKeywords     []string `json:"matched_keywords"`
	TopKeywords         string   `json:"top_keywords"`
	ATSReadabilityScore int      `json:"ats_readability_score"`
}

type Phase2Result struct {
	Strategy             Strategy         `json:"strategy"`
	MatchScore           int              `json:"match_score"`
	ImprovedBulletPoints []ImprovedBullet `json:"improved_bullet_points"`
	TailoredSummary      string           `json:"tailored_summary"`
	HonestAdvice         string           `json:"honest_advice"`
}

func normalizeNumbers(nums []interface{}) []string {
	var result []string
	for _, n := range nums {
		result = append(result, fmt.Sprintf("%v", n))
	}
	return result
}

type UsageRecord struct {
	UserID             string `json:"user_id"`
	UsageCount         int    `json:"usage_count"`
	UnlockedByFeedback bool   `json:"unlocked_by_feedback"`
	Feedback           string `json:"feedback"`
}

type UsageRequest struct {
	UserID       string `json:"user_id"`
	Action       string `json:"action"` // "increment" or "feedback"
	FeedbackText string `json:"feedback_text"`
}

type App struct {
	genaiClient *genai.Client
}

var ipRequestCounts sync.Map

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

// analyzeCV performs a strict parsing, extracts facts, then creates bullet points.
func (a *App) analyzeCV(ctx context.Context, extractedText, jobDescription, targetRole string) (AnalysisResponse, error) {
	log.Printf("[PIPELINE-START] Role Selected: '%s', CV Text Length: %d chars", targetRole, len(extractedText))
	
	var finalAnalysis AnalysisResponse

	setupModel := func(modelName string, isJSON bool) *genai.GenerativeModel {
		model := a.genaiClient.GenerativeModel(modelName)
		model.SystemInstruction = &genai.Content{
			Parts: []genai.Part{genai.Text(SystemInstruction)},
		}
		if isJSON {
			model.ResponseMIMEType = "application/json"
		}
		return model
	}

	generateWithRetry := func(model *genai.GenerativeModel, prompt string) (*genai.GenerateContentResponse, error) {
		resp, err := model.GenerateContent(ctx, genai.Text(prompt))
		if err != nil {
			if strings.Contains(err.Error(), "429") {
				log.Printf("Quota exceeded (429) for model %s, waiting 60s before retry...", GeminiModel)
				time.Sleep(60 * time.Second)
				return model.GenerateContent(ctx, genai.Text(prompt))
			}
			return nil, err
		}
		return resp, nil
	}

	// 1. PHASE 1: Extraction & Light Analysis
	var phase1 Phase1Result
	intelPrompt := fmt.Sprintf(
		"Perform a CV extraction and light keyword scan.\n\n"+
			"OUTPUT STRICTLY VALID JSON. Do not include trailing commas. Do not include comments.\n"+
			"{\n"+
			"  \"is_cv\": bool,\n"+
			"  \"contact\": {\"name\": \"\", \"title\": \"\", \"location\": \"\", \"phone\": \"\", \"email\": \"\", \"portfolio\": \"\", \"linkedin\": \"\"},\n"+
			"  \"roles\": [{\"title\": \"\", \"company\": \"\", \"duration\": \"\", \"original_bullets\": [\"\"]}],\n"+
			"  \"education\": [{\"institution\": \"\", \"degree\": \"\", \"start_date\": \"\", \"end_date\": \"\", \"grade\": \"\", \"coursework\": [\"\"]}],\n"+
			"  \"certifications\": [\"\"],\n"+
			"  \"projects\": [{\"name\": \"\", \"description\": \"\", \"tech_stack\": [\"\"], \"link\": \"\"}],\n"+
			"  \"achievements\": [], \"tools\": [], \"numbers\": [], \n"+
			"  \"top_keywords\": \"comma-separated list of top 5 critical technical keywords from the JD\",\n"+
			"  \"matched_keywords\": [], \"missing_keywords\": [],\n"+
			"  \"ats_readability_score\": int\n"+
			"}\n\n"+
			"CRITICAL EXTRACTION RULE: Extract the candidate's full name exactly as written at the top of the CV — preserve exact spelling, capitalisation, and spacing. Do not modify, correct, or reformat the name in any way.\n\n"+
			"CRITICAL EXTRACTION RULE: For tools and software, only extract specifically named tools (e.g. Figma, Photoshop, Canva). If a tool category is mentioned without a specific name, omit it entirely rather than writing (Unspecified).\n\n"+
			"CRITICAL EXTRACTION RULE: Always return the numbers array strictly as strings, never as integers. Example: use '30' not 30.\n\n"+
			"--- CV ---\n%s\n\n--- JD ---\n%s",
		extractedText, jobDescription,
	)

	modelIntel := setupModel(GeminiModel, true)
	
	log.Printf("[PHASE-1-EXTRACTION] Starting extraction and analysis...")
	respIntel, err := generateWithRetry(modelIntel, intelPrompt)
	if err != nil {
		log.Printf("[PHASE-1-EXTRACTION] FAILED: %v", err)
		return finalAnalysis, fmt.Errorf("extraction phase failed: %w", err)
	}

	if len(respIntel.Candidates) > 0 {
		var intelRaw string
		for _, part := range respIntel.Candidates[0].Content.Parts {
			if text, ok := part.(genai.Text); ok {
				intelRaw += string(text)
			}
		}
		
		intelRaw = strings.TrimSpace(intelRaw)
		intelRaw = strings.TrimPrefix(intelRaw, "```json")
		intelRaw = strings.TrimPrefix(intelRaw, "```")
		intelRaw = strings.TrimSuffix(intelRaw, "```")

		if err := json.Unmarshal([]byte(intelRaw), &phase1); err != nil {
			log.Printf("[PHASE-1-EXTRACTION] JSON PARSING FAILED: %v\nRaw Output: %s", err, intelRaw)
			return finalAnalysis, fmt.Errorf("failed to parse Phase 1 JSON: %w", err)
		}
		log.Printf("[PHASE-1-EXTRACTION] SUCCESS")
	}

	// Pack Phase 1 details into final response
	finalAnalysis.IsCV = phase1.IsCV
	finalAnalysis.CVFacts = phase1.CVFacts
	finalAnalysis.ATSReadabilityScore = phase1.ATSReadabilityScore
	finalAnalysis.MatchedKeywords = phase1.MatchedKeywords
	finalAnalysis.MissingKeywords = phase1.MissingKeywords

	keywordsRaw := phase1.TopKeywords
	if keywordsRaw == "" && len(phase1.MatchedKeywords) > 0 {
		n := len(phase1.MatchedKeywords)
		if n > 5 {
			n = 5
		}
		keywordsRaw = strings.Join(phase1.MatchedKeywords[:n], ", ")
	}

	missingKeywordsStr := strings.Join(phase1.MissingKeywords, ", ")
	if missingKeywordsStr == "" {
		missingKeywordsStr = "None"
	}

	var rolesBlock strings.Builder
	for i, r := range phase1.CVFacts.Roles {
		rolesBlock.WriteString(fmt.Sprintf("Role %d: %s @ %s (%s)\n", i+1, r.Title, r.Company, r.Duration))
		for _, b := range r.OriginalBullets {
			rolesBlock.WriteString(fmt.Sprintf("  - %s\n", b))
		}
		rolesBlock.WriteString("\n")
	}
	numbersCleaned := normalizeNumbers(phase1.CVFacts.Numbers)

	// 2. PHASE 2: Strategy + Generation
	rewritePrompt := fmt.Sprintf(
`You are a Senior Nigerian Recruiter.

Based on the candidate's CV facts and the job description, formulate a strategic recruitment positioning strategy, and generate a tailored CV summary and bullet points.

OUTPUT STRICTLY VALID JSON. Do not include trailing commas. Do not include comments. Do not include explanations outside the JSON.
{
  "match_score": int,
  "strategy": {
    "target_positioning": "string",
    "narrative_angle": "string",
    "seniority_level": "string",
    "market_tier": "string (tier_1, tier_2, tier_3)",
    "key_strengths": ["string"],
    "weak_areas": ["string"],
    "risk_flags": [
      {"issue": "string", "severity": "high | medium | low"}
    ],
    "repositioning_strategy": "one-sentence high-level summary of the tactical shift",
    "bullet_focus": "string",
    "ats_strategy": "string",
    "confidence_score": int,
    "alignment": "string (strong, moderate, weak)",
    "recommended_action": "string (proceed, upskill, pivot_role, risky)"
  },
  "improved_bullet_points": [
    {"role": "string", "bullet": "string"}
  ],
  "tailored_summary": "string",
  "honest_advice": "A direct, 60-100 word 'Straight Talk' section providing honest career coaching, naming gaps/strengths and 1 concrete recommendation."
}

--- STRATEGY RULES ---
1. Enforcement: alignment must be exactly one of: strong, moderate, weak.
2. Enforcement: recommended_action must be exactly one of: proceed, upskill, pivot_role, risky.
3. Enforcement: market_tier must be exactly one of: tier_1, tier_2, tier_3.
4. HONESTY RULE: If the candidate is a poor fit for the job description, you must clearly reflect this in: alignment = "weak" and recommended_action = "pivot_role" or "risky".

--- GENERATION RULES ---
You must remain truthful to the candidate’s experience. You may: combine similar responsibilities, reframe tasks into achievements, infer impact WITHOUT inventing numbers, and prioritize certain tools based on job relevance. 
You must NOT: create fake companies, create fake roles, introduce tools not present in CVFacts.
You must NOT assign a tool to a bullet point for a role where that tool did not appear in the original bullets for that role. Each bullet must only reference tools that were present in that specific role's original content.

1. BELIEVABILITY OVER HYPE: Aim for a tone that is believable and grounded rather than overly "market-y" or impressive. Professional and realistic is better than salesy.
2. PRESERVE STRONG BULLETS: Before rewriting any bullet, check if it already follows APR structure with a specific metric. If a bullet already contains a concrete action, specific context, and a measurable result (e.g. "Built 3 automated Power BI dashboards tracking user acquisition metrics, reducing manual reporting time by 60%"), enhance it minimally — do not simplify it, do not split it, do not remove the metric. Only fully rewrite bullets that are passive, vague, or duty-based.
3. PRESERVE DETAIL: Do not replace strong specific bullets with generic summaries. If a bullet already demonstrates real work (Action + Project + Result), enhance it — do not simplify it.
4. Write 4-6 high impact bullets. Quality over rigid count.
5. Every bullet MUST follow strict APR: Action verb + specifically what you did + measurable result. Start each bullet with strong verbs like: Managed, Resolved, Analyzed, Delivered.
6. If numbers are lacking, use scope-based phrasing (e.g., 'managed multiple clients'). If merging experiences, you may assign the role as "General Experience". 
7. If the CV lacks sufficient experience, focus on education, projects, or transferable skills to avoid forcing professional-level achievements.
8. Max 20 words per bullet. Address the Strategy positioning.

9. SUMMARY RULE: exactly 50 words. Must follow this exact sequence:
[Professional identity noun that matches their actual degree/field] + [experience level] + [specific domain or tool] + [1 quantified achievement pulled directly from CVFacts] + [target goal or sector].
CRITICAL: Start with a noun identity ("Results-driven Statistics graduate..." / [Identity Description] graduate...). Never start with a past-tense verb. Never reference a discipline, institution, or skill not present in CVFacts.

10. STRAIGHT TALK (honest_advice field): minimum 60 words, maximum 100 words. This is the most important section for the candidate. Be direct, specific, and honest. Name the actual gaps, name the actual strengths, and give one concrete actionable recommendation. Do not be vague or generic. Do not repeat what is already in the summary.

CANDIDATE ROLES (use exact role titles from this list only, use original bullets as your source of truth):
%s

ABSENT KEYWORDS (these skills are not in the candidate's CV — do not introduce them into bullets under any circumstance. If the JD requires these and they are genuinely absent, reflect that honestly in match_score and weak_areas only): %s
JD KEYWORDS (Include at least one in every bullet): %s

--- VERIFIED FACTS ---
Roles: 
%s
Achievements: %s
Tools: %s
Numbers: %s

--- ROLE CONTEXT RULES (STRICTLY APPLY THESE TO YOUR OUTPUT) ---
%s

--- JD ---
%s`,
		rolesBlock.String(),
		missingKeywordsStr,
		keywordsRaw,
		rolesBlock.String(),
		strings.Join(phase1.CVFacts.Achievements, "; "),
		strings.Join(phase1.CVFacts.Tools, ", "),
		strings.Join(numbersCleaned, ", "),
		getRoleContext(targetRole),
		jobDescription,
	)

	modelRewrite := setupModel(GeminiModel, true)
	
	log.Printf("[PHASE-2-STRATEGY-GENERATE] Starting unified strategy and rewrite...")
	respRewrite, err := generateWithRetry(modelRewrite, rewritePrompt)
	if err != nil {
		log.Printf("[PHASE-2-STRATEGY-GENERATE] FAILED: %v -> Gracefully returning Phase 1 facts instead of crashing.", err)
		return finalAnalysis, nil // Graceful Fallback
	}

	var rewriteRaw string
	if len(respRewrite.Candidates) > 0 {
		for _, part := range respRewrite.Candidates[0].Content.Parts {
			if text, ok := part.(genai.Text); ok {
				rewriteRaw += string(text)
			}
		}
	}
	
	rewriteRaw = strings.TrimSpace(rewriteRaw)
	rewriteRaw = strings.TrimPrefix(rewriteRaw, "```json")
	rewriteRaw = strings.TrimPrefix(rewriteRaw, "```")
	rewriteRaw = strings.TrimSuffix(rewriteRaw, "```")

	var phase2 Phase2Result
	if err := json.Unmarshal([]byte(rewriteRaw), &phase2); err != nil {
		log.Printf("[PHASE-2-STRATEGY-GENERATE] JSON PARSING FAILED: %v\nRaw Output: %s", err, rewriteRaw)
		log.Printf("[PHASE-2-STRATEGY-GENERATE] Gracefully returning Phase 1 facts instead of crashing.")
		return finalAnalysis, nil // Graceful Fallback
	} else {
		log.Printf("[PHASE-2-STRATEGY-GENERATE] SUCCESS")
		finalAnalysis.ImprovedBulletPoints = phase2.ImprovedBulletPoints
		finalAnalysis.TailoredSummary = phase2.TailoredSummary
		finalAnalysis.HonestAdvice = phase2.HonestAdvice
		finalAnalysis.Strategy = phase2.Strategy
		finalAnalysis.MatchScore = phase2.MatchScore
		
		// Map Status String explicitly internally
		if finalAnalysis.MatchScore >= 75 && finalAnalysis.Strategy.Alignment == "strong" {
			finalAnalysis.CandidateStatus = "High Potential"
		} else if finalAnalysis.MatchScore < 50 || finalAnalysis.Strategy.Alignment == "weak" {
			finalAnalysis.CandidateStatus = "Misaligned"
		} else {
			finalAnalysis.CandidateStatus = "Needs Work"
		}
	}

	return finalAnalysis, nil
}

func (a *App) setCORS(w http.ResponseWriter, r *http.Request) bool {
	origin := r.Header.Get("Origin")
	allowedOrigin := os.Getenv("ALLOWED_ORIGIN")

	if allowedOrigin == "" || allowedOrigin == "*" {
		w.Header().Set("Access-Control-Allow-Origin", "*")
	} else {
		allowedOrigins := strings.Split(allowedOrigin, ",")
		for _, o := range allowedOrigins {
			if strings.TrimSpace(o) == origin {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				break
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

		url := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=*", supabaseURL, userID)
		req, _ := http.NewRequest("GET", url, nil)
		req.Header.Set("apikey", supabaseKey)
		req.Header.Set("Authorization", "Bearer "+supabaseKey)

		client := &http.Client{}
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("Supabase GET error: %v", err)
			http.Error(w, "Supabase communication error", http.StatusInternalServerError)
			return
		}
		defer resp.Body.Close()

		var records []UsageRecord
		json.NewDecoder(resp.Body).Decode(&records)

		result := UsageRecord{UserID: userID, UsageCount: 0, UnlockedByFeedback: false}
		if len(records) > 0 {
			result = records[0]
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

		// 1. Fetch current record
		fetchURL := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=*", supabaseURL, uReq.UserID)
		fReq, _ := http.NewRequest("GET", fetchURL, nil)
		fReq.Header.Set("apikey", supabaseKey)
		fReq.Header.Set("Authorization", "Bearer "+supabaseKey)

		client := &http.Client{}
		fResp, err := client.Do(fReq)
		var current UsageRecord
		if err == nil {
			var records []UsageRecord
			json.NewDecoder(fResp.Body).Decode(&records)
			fResp.Body.Close()
			if len(records) > 0 {
				current = records[0]
			}
		}

		// 2. Prepare update
		newRecord := current
		newRecord.UserID = uReq.UserID
		newRecord.UsageCount++ // Both actions increment by 1

		if uReq.Action == "feedback" {
			newRecord.UnlockedByFeedback = true
			if newRecord.Feedback == "" {
				newRecord.Feedback = uReq.FeedbackText
			} else if uReq.FeedbackText != "" {
				newRecord.Feedback = newRecord.Feedback + "\n---\n" + uReq.FeedbackText
			}
		}

		// 3. Upsert
		upsertURL := fmt.Sprintf("%s/rest/v1/usage_tracking", supabaseURL)
		body, _ := json.Marshal(newRecord)
		uReqPost, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
		uReqPost.Header.Set("apikey", supabaseKey)
		uReqPost.Header.Set("Authorization", "Bearer "+supabaseKey)
		uReqPost.Header.Set("Content-Type", "application/json")
		uReqPost.Header.Set("Prefer", "resolution=merge-duplicates")

		uResp, err := client.Do(uReqPost)
		if err != nil {
			log.Printf("Supabase POST error: %v", err)
			http.Error(w, "Supabase update error", http.StatusInternalServerError)
			return
		}
		defer uResp.Body.Close()

		w.Header().Set("Content-Type", "application/json")
		if uResp.StatusCode >= 200 && uResp.StatusCode < 300 {
			json.NewEncoder(w).Encode(map[string]string{"status": "success"})
		} else {
			io.Copy(os.Stderr, uResp.Body)
			http.Error(w, "Failed to upsert to Supabase", http.StatusInternalServerError)
		}
		return
	}

	http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
}

func (a *App) processHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Only POST method is allowed", http.StatusMethodNotAllowed)
		return
	}

	// Rate Limiting
	clientIP := getClientIP(r)
	countVal, _ := ipRequestCounts.LoadOrStore(clientIP, 0)
	count := countVal.(int)

	if count >= 3 {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusTooManyRequests)
		json.NewEncoder(w).Encode(map[string]string{
			"error":   "free_limit_reached",
			"message": "You have used your 3 free CV optimizations.",
		})
		return
	}
	ipRequestCounts.Store(clientIP, count+1)

	// Parse multipart form
	err := r.ParseMultipartForm(10 << 20) // 10 MB limit
	if err != nil {
		http.Error(w, "Failed to parse multipart form", http.StatusBadRequest)
		return
	}

	// Capture the Job Description and Target Role from the form
	jobDescription := r.FormValue("job_description")
	targetRole := r.FormValue("target_role")

	var extractedText string

	// Check for raw CV text first (paste-text mode), otherwise use PDF file
	cvText := r.FormValue("cv_text")
	if strings.TrimSpace(cvText) != "" {
		log.Println("[INPUT] Using pasted CV text (raw text mode)")
		extractedText = cvText
	} else {
		file, _, err := r.FormFile("file")
		if err != nil {
			http.Error(w, "Missing 'file' or 'cv_text' field in form", http.StatusBadRequest)
			return
		}
		defer file.Close()

		// Read the entire upload into memory
		buf, err := io.ReadAll(file)
		if err != nil {
			http.Error(w, "Error reading file", http.StatusInternalServerError)
			return
		}

		// Initialize the PDF reader
		pdfReader, err := pdf.NewReader(bytes.NewReader(buf), int64(len(buf)))
		if err != nil {
			http.Error(w, fmt.Sprintf("Error initializing PDF reader: %v", err), http.StatusInternalServerError)
			return
		}

		// Extract plain text
		b, err := pdfReader.GetPlainText()
		if err != nil {
			http.Error(w, fmt.Sprintf("Error getting plain text: %v", err), http.StatusInternalServerError)
			return
		}

		extractedTextBytes, err := io.ReadAll(b)
		if err != nil {
			http.Error(w, "Error reading extracted text", http.StatusInternalServerError)
			return
		}
		extractedText = string(extractedTextBytes)
	}

	trimmedText := strings.TrimSpace(extractedText)

	// Quality check: Is the CV readable?
	// 1. Minimum length check
	// 2. Garbage characters check (ratio of alphanumeric characters)
	isReadable := true
	if len(trimmedText) < 200 {
		isReadable = false
	} else {
		// Calculate alphanumeric ratio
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
		// If less than 40% of non-space characters are alphanumeric, it's likely garbage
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

	// Call Gemini for analysis
	analysis, err := a.analyzeCV(r.Context(), extractedText, jobDescription, targetRole)
	if err != nil {
		log.Printf("AI analysis failed: %v", err)
		http.Error(w, fmt.Sprintf("Failed to analyze CV with AI: %v", err), http.StatusInternalServerError)
		return
	}

	// Send JSON response
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	if err := json.NewEncoder(w).Encode(analysis); err != nil {
		log.Printf("Failed to encode JSON response: %v", err)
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
	
	log.Printf("[SUCCESS] %s | %s | %s | %d | %s", name, maskedPhone, targetRole, analysis.MatchScore, analysis.Strategy.Alignment)
}

func main() {
	// Initialize godotenv (loads .env if it exists)
	err := godotenv.Load()
	if err != nil {
		log.Println("No .env file found or error loading it, continuing...")
	}

	apiKey := os.Getenv("GEMINI_API_KEY")
	if apiKey == "" || apiKey == "your_key_here" {
		log.Println("FATAL: GEMINI_API_KEY is not set in the environment")
		os.Exit(1)
	}

	ctx := context.Background()
	client, err := genai.NewClient(ctx, option.WithAPIKey(apiKey))
	if err != nil {
		log.Fatalf("Failed to create Gemini client: %v", err)
	}
	defer client.Close()
	log.Printf("Gemini client successfully initialized! (Version: %s, Model: %s)", PipelineVersion, GeminiModel)

	app := &App{genaiClient: client}

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status": "healthy", "service": "nextrole-ng"}`))
	})
	http.HandleFunc("/process", app.processHandler)
	http.HandleFunc("/usage", app.usageHandler)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	if !strings.HasPrefix(port, ":") {
		port = ":" + port
	}

	log.Printf("Starting server on port %s...\n", port)

	err = http.ListenAndServe(port, nil)
	if err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}
