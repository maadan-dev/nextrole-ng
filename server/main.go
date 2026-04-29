package main

import (
	"archive/zip"
	"bytes"
	"context"
	crand "crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"image/color"
	"image/png"
	"io"
	"log"
	"math"
	"net"
	"net/http"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"syscall"
	"sync"
	"time"
	"unicode"

	"github.com/fogleman/gg"
	mrand "math/rand"
	"github.com/dslipak/pdf"
	"github.com/google/generative-ai-go/genai"
	"github.com/joho/godotenv"
	"google.golang.org/api/option"
)

const GeminiModel = "gemini-3-flash-preview"
const PipelineVersion = "v2.2-retry"

const SystemInstruction = `You are a Senior Nigerian HR Consultant and Executive Career Coach.`

var sharedHTTPClient = &http.Client{Timeout: 10 * time.Second}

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
	Degraded             bool             `json:"degraded"`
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
	MatchedKeywordCount  int              `json:"matched_keyword_count"`
	TotalJDKeywords      int              `json:"total_jd_keywords"`
	AlignmentLevel       string           `json:"alignment_level"`
	RiskFlagCount        int              `json:"risk_flag_count"`
	BulletQuality        string           `json:"bullet_quality"`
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

func formatEducation(education []Education) string {
	var sb strings.Builder
	for i, edu := range education {
		sb.WriteString(fmt.Sprintf("Education %d: %s at %s", i+1, edu.Degree, edu.Institution))
		if edu.Grade != "" {
			sb.WriteString(fmt.Sprintf(" (Grade: %s)", edu.Grade))
		}
		if edu.StartDate != "" || edu.EndDate != "" {
			sb.WriteString(fmt.Sprintf(" [%s - %s]", edu.StartDate, edu.EndDate))
		}
		if len(edu.Coursework) > 0 {
			sb.WriteString(fmt.Sprintf("\n  Relevant Coursework: %s", strings.Join(edu.Coursework, ", ")))
		}
		sb.WriteString("\n")
	}
	if sb.Len() == 0 {
		return "None provided"
	}
	return sb.String()
}

func formatProjects(projects []Project) string {
	var sb strings.Builder
	for i, proj := range projects {
		sb.WriteString(fmt.Sprintf("Project %d: %s", i+1, proj.Name))
		if proj.Description != "" {
			sb.WriteString(fmt.Sprintf(" — %s", proj.Description))
		}
		if len(proj.TechStack) > 0 {
			sb.WriteString(fmt.Sprintf(" [Stack: %s]", strings.Join(proj.TechStack, ", ")))
		}
		if proj.Link != "" {
			sb.WriteString(fmt.Sprintf(" (%s)", proj.Link))
		}
		sb.WriteString("\n")
	}
	if sb.Len() == 0 {
		return "None provided"
	}
	return sb.String()
}

type UsageRecord struct {
	UserID             string  `json:"user_id"`
	UsageCount         int     `json:"usage_count"`
	UsageLimit         int     `json:"usage_limit"`
	Feedback           string  `json:"feedback,omitempty"`
	UnlockedByFeedback bool    `json:"unlocked_by_feedback"`
	Name               string  `json:"name,omitempty"`
	LastRole           string  `json:"last_role,omitempty"`
	LastScore          *int    `json:"last_score,omitempty"`
	LastAlignment      string  `json:"last_alignment,omitempty"`
}

type UsageRequest struct {
	UserID       string `json:"user_id"`
	Action       string `json:"action"` // "increment" or "feedback"
	FeedbackText string `json:"feedback_text"`
}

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

type ShareRecord struct {
	ID              string `json:"id"`
	Score           int    `json:"score"`
	Role            string `json:"role"`
	Status          string `json:"status"`
	Alignment       string `json:"alignment"`
	ATSScore        int    `json:"ats_score"`
	KeywordsMatched int    `json:"keywords_matched"`
	CreatedAt       string `json:"created_at"`
}

type App struct {
	genaiClient *genai.Client
}

// ipRequestCounts sync.Map removed for Supabase IP rate limits
var adminSessions sync.Map // token → expiry time.Time

func generateRandomID(length int) string {
	const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	seed := mrand.New(mrand.NewSource(time.Now().UnixNano()))
	b := make([]byte, length)
	for i := range b {
		b[i] = charset[seed.Intn(len(charset))]
	}
	return string(b)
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

func sendSSE(w http.ResponseWriter, flusher http.Flusher, event string, data interface{}) {
	jsonData, err := json.Marshal(data)
	if err != nil {
		return
	}
	fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event, jsonData)
	flusher.Flush()
}

func (a *App) checkUsageLimit(ctx context.Context, userID string) (bool, error) {
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	if supabaseURL == "" || supabaseKey == "" || userID == "" {
		return false, nil // If Supabase not configured, allow through
	}

	url := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=usage_count,usage_limit",
		supabaseURL, userID)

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

// analyzeCV performs a strict parsing, extracts facts, then creates bullet points.
func (a *App) analyzeCV(
	ctx context.Context,
	extractedText string,
	cvFileRef *genai.File,
	jobDescription string,
	targetRole string,
	w http.ResponseWriter,
	flusher http.Flusher,
) (AnalysisResponse, error) {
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

	generateWithRetry := func(ctx context.Context, model *genai.GenerativeModel, parts ...genai.Part) (*genai.GenerateContentResponse, error) {
		resp, err := model.GenerateContent(ctx, parts...)
		if err != nil {
			if strings.Contains(err.Error(), "429") {
				log.Printf("[RATE-LIMIT] Gemini quota exceeded (429) - returning error immediately")
				return nil, fmt.Errorf("service_busy")
			}
			return nil, err
		}
		return resp, nil
	}
	
	var phase1 Phase1Result
	extractionSchema := `{
  "is_cv": bool,
  "contact": {"name": "", "title": "", "location": "", "phone": "", "email": "", "portfolio": "", "linkedin": ""},
  "roles": [{"title": "", "company": "", "duration": "", "original_bullets": [""]}],
  "education": [{"institution": "", "degree": "", "start_date": "", "end_date": "", "grade": "", "coursework": [""]}],
  "certifications": [""],
  "projects": [{"name": "", "description": "", "tech_stack": [""], "link": ""}],
  "achievements": [], "tools": [], "numbers": [], 
  "top_keywords": "comma-separated list of top 5 critical technical keywords from the JD",
  "matched_keywords": [], "missing_keywords": [],
  "ats_readability_score": int
}`
	
	intelPrompt := "Perform a CV extraction and light keyword scan.\n\n" +
		"OUTPUT STRICTLY VALID JSON. Do not include trailing commas. Do not include comments.\n" +
		extractionSchema + "\n\n" +
		"CRITICAL EXTRACTION RULE: Extract the candidate's full name exactly as written at the top of the CV — preserve exact spelling, capitalisation, and spacing. Do not modify, correct, or reformat the name in any way.\n\n" +
		"CRITICAL EXTRACTION RULE: For tools and software, only extract specifically named tools (e.g. Figma, Photoshop, Canva). If a tool category is mentioned without a specific name, omit it entirely rather than writing (Unspecified).\n\n" +
		"CRITICAL EXTRACTION RULE: Always return the numbers array strictly as strings, never as integers. Example: use '30' not 30.\n\n" +
		"--- CV ---\n" + extractedText + "\n\n--- JD ---\n" + jobDescription

	var phase1Parts []genai.Part

	if cvFileRef != nil {
		// Use Gemini multimodal — pass document directly
		phase1Parts = []genai.Part{
			genai.FileData{
				URI:      cvFileRef.URI,
				MIMEType: cvFileRef.MIMEType,
			},
			genai.Text("Extract structured CV data and perform keyword analysis from this document.\n\n" +
				"OUTPUT STRICTLY VALID JSON.\n" +
				extractionSchema + "\n\n" +
				"CRITICAL EXTRACTION RULE: Extract the candidate's full name exactly as written at the top of the CV — preserve exact spelling, capitalisation, and spacing. Do not modify, correct, or reformat the name in any way.\n\n" +
				"CRITICAL EXTRACTION RULE: For tools and software, only extract specifically named tools (e.g. Figma, Photoshop, Canva). If a tool category is mentioned without a specific name, omit it entirely rather than writing (Unspecified).\n\n" +
				"CRITICAL EXTRACTION RULE: Always return the numbers array strictly as strings, never as integers. Example: use '30' not 30.\n\n" +
				"--- JD ---\n" + jobDescription),
		}
	} else {
		// Fallback: use extracted text as before
		phase1Parts = []genai.Part{
			genai.Text(intelPrompt),
		}
	}

	modelIntel := setupModel(GeminiModel, true)
	
	phase1Ctx, phase1Cancel := context.WithTimeout(ctx, 90*time.Second)
	defer phase1Cancel()

	if cvFileRef != nil {
		log.Printf("[PHASE-1-EXTRACTION] Starting extraction with file: URI=%s, MIME=%s", cvFileRef.URI, cvFileRef.MIMEType)
	} else {
		log.Printf("[PHASE-1-EXTRACTION] Starting extraction with text (length: %d)", len(extractedText))
	}
	respIntel, err := generateWithRetry(phase1Ctx, modelIntel, phase1Parts...)
	if err != nil {
		if strings.Contains(err.Error(), "service_busy") {
			sendSSE(w, flusher, "error", map[string]string{
				"message": "We're experiencing high demand right now. Please try again in a minute.",
			})
		} else {
			sendSSE(w, flusher, "error", map[string]string{
				"message": "Failed to process CV. Please try again.",
			})
		}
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

		// Handle Gemini returning an array instead of object
		if strings.HasPrefix(intelRaw, "[") {
			var arr []json.RawMessage
			if json.Unmarshal([]byte(intelRaw), &arr) == nil && len(arr) > 0 {
				intelRaw = string(arr[0])
				log.Printf("[PHASE-1-EXTRACTION] Gemini returned array — unwrapped first element")
			}
		}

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

	// SSE: Stream Phase 1 extraction results
	sendSSE(w, flusher, "phase1_complete", map[string]interface{}{
		"cv_facts":             phase1.CVFacts,
		"matched_keywords":     phase1.MatchedKeywords,
		"missing_keywords":     phase1.MissingKeywords,
		"ats_readability_score": phase1.ATSReadabilityScore,
		"is_cv":                phase1.IsCV,
	})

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
		rolesBlock.WriteString("  Original bullets:\n")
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
  "matched_keyword_count": int,
  "total_jd_keywords": int,
  "alignment_level": "string (none, weak, moderate, strong, excellent)",
  "risk_flag_count": int,
  "bullet_quality": "string (poor, fair, good, strong)",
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
    "recommended_action": "string (proceed, upskill, pivot_role, risky)"
  },
  "improved_bullet_points": [
    {"role": "string", "bullet": "string"}
  ],
  "tailored_summary": "string",
  "honest_advice": "A direct, 60-100 word 'Straight Talk' section providing honest career coaching, naming gaps/strengths and 1 concrete recommendation."
}

--- STRATEGY RULES ---
1. Enforcement: alignment_level must be exactly one of: none, weak, moderate, strong, excellent.
2. Enforcement: bullet_quality must be exactly one of: poor, fair, good, strong.
3. Enforcement: recommended_action must be exactly one of: proceed, upskill, pivot_role, risky.
4. Enforcement: market_tier must be exactly one of: tier_1, tier_2, tier_3.
5. HONESTY RULE: If the candidate is a poor fit for the job description, you must clearly reflect this in: alignment_level = "none" or "weak" and recommended_action = "pivot_role" or "risky".
6. matched_keyword_count = number of JD keywords that appear in the candidate's CV. total_jd_keywords = total number of distinct technical/role keywords extracted from the JD. risk_flag_count = total number of risk_flags entries.

--- GENERATION RULES ---
CRITICAL TRUTHFULNESS OVERRIDE: When adapting experience for a different role (e.g., framing teaching for a corporate role), you must TRANSLATE skills, not FABRICATE duties. 
- Allowed: Reframing "Taught 50 students" into "Managed a cohort of 50 individuals, demonstrating presentation and stakeholder management skills."
- Forbidden: Claiming a teacher digitized records, managed financial accounts, or generated sales leads if those actions are not explicitly in the CVFacts.
- Missing Metrics: If the original CV lacks numbers/percentages, use scope-based phrasing (e.g., 'multiple', 'daily', 'a cohort of'). NEVER invent a number or percentage to satisfy the APR format.

ROLE FORMAT RULE: Each bullet's "role" field MUST use the exact format "TITLE @ COMPANY" matching one of the candidate roles listed above. Example: "Data Analyst Intern (NYSC) @ Cowrywise". No variations, no reversals, no title-only values.
You must remain truthful to the candidate’s experience.
You must NOT: create fake companies, create fake roles, introduce tools not present in CVFacts.
You must NOT assign a tool to a bullet point for a role where that tool did not appear in that role's original bullets. Each bullet must only reference tools present in that specific role's original content.

1. BELIEVABILITY OVER HYPE: Aim for a tone that is believable and grounded rather than overly "market-y" or impressive. Professional and realistic is better than salesy.
2. PRESERVE STRONG BULLETS: Before rewriting any bullet, check if it already follows APR structure with a specific metric. If a bullet already contains a concrete action, specific context, and a measurable result (example: "Built 3 automated Power BI dashboards tracking user acquisition metrics, reducing manual reporting time by 60%%"), enhance it minimally — do not simplify it, do not split it, do not remove the metric. Only fully rewrite bullets that are passive, vague, or duty-based.
3. PRESERVE DETAIL: Do not replace strong specific bullets with generic summaries. If a bullet already demonstrates real work (Action + Project + Result), enhance it — do not simplify it.
4. Write 4-6 high impact bullets. Quality over rigid count.
5. Every bullet MUST follow strict APR: Action verb + specifically what you did + measurable result. Start each bullet with strong verbs like: Managed, Resolved, Analyzed, Delivered.
6. If numbers are lacking, use scope-based phrasing (e.g., 'managed multiple clients'). If merging experiences, you may assign the role as "General Experience". 
7. If the CV lacks sufficient experience, focus on education, projects, or transferable skills to avoid forcing professional-level achievements.
8. Max 20 words per bullet. Address the Strategy positioning.

9. SUMMARY RULE: exactly 50 words. Must follow this exact sequence:
[Professional identity noun matching their actual degree or field from CVFacts] + [experience level] + [specific domain or tool from CVFacts] + [1 quantified achievement pulled directly from CVFacts numbers or achievements] + [target goal or sector].
CRITICAL: Start with a noun identity ("Results-driven Statistics graduate..." or "Detail-oriented Data Analyst..."). Never start with a past-tense verb. Never reference a discipline, institution, or tool not present in CVFacts.

10. STRAIGHT TALK (honest_advice field): minimum 60 words, maximum 100 words. This is the most important section for the candidate. Be direct, specific, and honest. Name the actual gaps, name the actual strengths, and give one concrete actionable recommendation. If alignment is "weak" or recommended_action is "pivot_role", you MUST name at least one specific alternative Nigerian programme or company the candidate should target instead. Do not repeat what is already in the summary. Do not soften criticism with corporate language.

11. LINKEDIN WARNING: If the candidate's LinkedIn field is empty or missing, check if the word "LinkedIn" exists in the CV text. If the word exists but the URL is missing (likely due to it being a hidden hyperlink), do not flag it as missing. Instead, add a risk_flag with issue: "Visible LinkedIn URL recommended — keeping your profile as a hidden hyperlink can prevent some legacy ATS systems from correctly indexing your profile." and severity: "low". Only flag as "medium" severity if the word "LinkedIn" is completely absent.

CRITICAL NEGATIVE CONSTRAINT: The following keywords are ABSENT from the candidate's CV. You are strictly forbidden from writing these words anywhere in the tailored_summary or the improved_bullet_points. Do not attempt to compensate for their absence. Reflect missing skills honestly in the weak_areas and honest_advice fields only: %s
JD KEYWORDS (Include at least one in every bullet): %s

--- VERIFIED FACTS ---
Roles (use exact role titles from this list only, in exact format "TITLE @ COMPANY". Original bullets are your source of truth — do not invent content not present here): 
%s
Achievements: %s
Tools: %s
Numbers: %s
Education: %s
Projects: %s

--- ROLE CONTEXT RULES (STRICTLY APPLY THESE TO YOUR OUTPUT) ---
%s

--- JD ---
%s`,
		missingKeywordsStr,
		keywordsRaw,
		rolesBlock.String(),
		strings.Join(phase1.CVFacts.Achievements, "; "),
		strings.Join(phase1.CVFacts.Tools, ", "),
		strings.Join(numbersCleaned, ", "),
		formatEducation(phase1.CVFacts.Education),
		formatProjects(phase1.CVFacts.Projects),
		getRoleContext(targetRole),
		jobDescription,
	)

	modelRewrite := setupModel(GeminiModel, true)
	
	phase2Ctx, phase2Cancel := context.WithTimeout(ctx, 90*time.Second)
	defer phase2Cancel()

	log.Printf("[PHASE-2-STRATEGY] Starting strategy and generation...")
	respRewrite, err := generateWithRetry(phase2Ctx, modelRewrite, genai.Text(rewritePrompt))
	if err != nil {
		if strings.Contains(err.Error(), "service_busy") {
			sendSSE(w, flusher, "error", map[string]string{
				"message": "We're experiencing high demand right now. Please try again in a minute.",
			})
		} else {
			sendSSE(w, flusher, "error", map[string]string{
				"message": "Failed to process CV. Please try again.",
			})
		}
		log.Printf("[PHASE-2-STRATEGY-GENERATE] FAILED: %v -> Gracefully returning Phase 1 facts instead of crashing.", err)
		finalAnalysis.Degraded = true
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
		finalAnalysis.Degraded = true
		return finalAnalysis, nil // Graceful Fallback
	} else {
		log.Printf("[PHASE-2-STRATEGY-GENERATE] SUCCESS")

		// DETERMINISTIC SCORE COMPUTATION from raw signals
		alignmentScoreMap := map[string]float64{
			"none": 0, "weak": 0.2, "moderate": 0.5,
			"strong": 0.8, "excellent": 1.0,
		}
		bulletScoreMap := map[string]float64{
			"poor": 0, "fair": 0.3, "good": 0.7, "strong": 1.0,
		}

		keywordRatio := 0.5 // default when no JD keywords
		if phase2.TotalJDKeywords > 0 {
			ratio := float64(phase2.MatchedKeywordCount) / float64(phase2.TotalJDKeywords)
			keywordRatio = math.Min(1.0, math.Max(0.0, ratio)) // Clamps between 0 and 1
		}

		alignVal := alignmentScoreMap[strings.ToLower(phase2.AlignmentLevel)]
		bulletVal := bulletScoreMap[strings.ToLower(phase2.BulletQuality)]
		riskPenalty := math.Max(0, 1.0-float64(phase2.RiskFlagCount)*0.2)

		rawScore := (0.4 * keywordRatio) +
			(0.3 * alignVal) +
			(0.2 * bulletVal) +
			(0.1 * riskPenalty)

		computedScore := int(math.Round(rawScore * 100))
		log.Printf("[SCORING] kwRatio=%.2f align=%s(%.1f) bullet=%s(%.1f) riskFlags=%d penalty=%.1f -> score=%d",
			keywordRatio, phase2.AlignmentLevel, alignVal, phase2.BulletQuality, bulletVal, phase2.RiskFlagCount, riskPenalty, computedScore)

		// Derive alignment label from alignment_level signal
		alignmentLabel := "moderate"
		switch strings.ToLower(phase2.AlignmentLevel) {
		case "none", "weak":
			alignmentLabel = "weak"
		case "moderate":
			alignmentLabel = "moderate"
		case "strong", "excellent":
			alignmentLabel = "strong"
		}
		phase2.Strategy.Alignment = alignmentLabel

		// OUTPUT VERIFICATION
		log.Printf("[VERIFICATION] Running output checks...")

		// Check 1: Summary word count
		summaryWords := len(strings.Fields(phase2.TailoredSummary))
		if summaryWords > 70 {
			log.Printf("[VERIFICATION] Summary too long: %d words — will truncate", summaryWords)
			words := strings.Fields(phase2.TailoredSummary)
			truncated := strings.Join(words[:60], " ")
			lastPunc := strings.LastIndexAny(truncated, ".!?")
			if lastPunc > 0 {
				phase2.TailoredSummary = truncated[:lastPunc+1]
			} else {
				phase2.TailoredSummary = truncated + "..."
			}
		}
		if summaryWords < 20 {
			log.Printf("[VERIFICATION] Summary too short: %d words", summaryWords)
		}

		// Check 2: Bullet role matching
		originalBulletCount := len(phase2.ImprovedBulletPoints)
		var validBullets []ImprovedBullet
		for _, b := range phase2.ImprovedBulletPoints {
			bulletRole := strings.ToLower(strings.TrimSpace(b.Role))
			matched := false
			for _, r := range phase1.CVFacts.Roles {
				rTitle := strings.ToLower(strings.TrimSpace(r.Title))
				rCompany := strings.ToLower(strings.TrimSpace(r.Company))
				
				if strings.Contains(bulletRole, rCompany) && strings.Contains(bulletRole, rTitle) {
					matched = true
					break
				}
				
				if strings.Contains(bulletRole, rCompany) {
					for _, w := range strings.Fields(rTitle) {
						if len(w) > 3 && strings.Contains(bulletRole, w) {
							matched = true
							break
						}
					}
				}
				if matched {
					break
				}
			}
			if matched {
				validBullets = append(validBullets, b)
			} else {
				log.Printf("[VERIFICATION] Bullet role '%s' does not match any CVFacts role — dropping", b.Role)
			}
		}
		if len(validBullets) > 0 {
			phase2.ImprovedBulletPoints = validBullets
		}

		// Check 3: Honest advice minimum length
		honestyWords := len(strings.Fields(phase2.HonestAdvice))
		if honestyWords < 30 {
			log.Printf("[VERIFICATION] Honest advice too short: %d words", honestyWords)
		}

		// Check 4: Recommended action vs alignment consistency
		if alignmentLabel == "weak" &&
			phase2.Strategy.RecommendedAction == "proceed" {
			log.Printf("[VERIFICATION] Inconsistent: alignment=weak but recommended_action=proceed — correcting")
			phase2.Strategy.RecommendedAction = "pivot_role"
		}

		log.Printf("[VERIFICATION] Complete — bullets retained: %d/%d",
			len(phase2.ImprovedBulletPoints),
			originalBulletCount)

		finalAnalysis.ImprovedBulletPoints = phase2.ImprovedBulletPoints
		finalAnalysis.TailoredSummary = phase2.TailoredSummary
		finalAnalysis.HonestAdvice = phase2.HonestAdvice
		finalAnalysis.Strategy = phase2.Strategy
		finalAnalysis.MatchScore = computedScore
		
		// Map Status String from deterministic score + derived alignment
		if computedScore >= 75 && alignmentLabel == "strong" {
			finalAnalysis.CandidateStatus = "High Potential"
		} else if computedScore < 50 || alignmentLabel == "weak" {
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
			frontendURL = "https://nextrole-ng.vercel.app"
		}
	}

	frontendURL = strings.TrimSpace(strings.Split(frontendURL, ",")[0])
	frontendURL = strings.TrimRight(frontendURL, "/")
	if frontendURL == "" {
		frontendURL = "https://nextrole-ng.vercel.app"
	}
	return frontendURL
}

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
		insertReq.Header.Set("apikey", supabaseKey)
		insertReq.Header.Set("Authorization", "Bearer "+supabaseKey)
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

		url := fmt.Sprintf("%s/rest/v1/share_records?id=eq.%s&select=*", supabaseURL, id)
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

	url := fmt.Sprintf("%s/rest/v1/share_records?id=eq.%s&select=*", supabaseURL, id)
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
		http.Redirect(w, r, "https://nextrole-ng.vercel.app", http.StatusFound)
		return
	}

	// Fetch share record from Supabase
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")

	url := fmt.Sprintf("%s/rest/v1/share_records?id=eq.%s&select=*", supabaseURL, id)
	fetchReq, err := http.NewRequestWithContext(r.Context(), "GET", url, nil)
	if err != nil {
		http.Redirect(w, r, "https://nextrole-ng.vercel.app/share/"+id, http.StatusFound)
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
</html>`, rec.Score, rec.Score, rec.Alignment, rec.Role, rec.ATSScore, rec.KeywordsMatched, apiBaseURL, id, apiBaseURL, id, frontendURL, id, frontendURL, id)
}

func (a *App) renderScoreCard(w http.ResponseWriter, score int, status, role, alignment string, atsScore, keywords int) {
	const W, H = 1200, 630
	dc := gg.NewContext(W, H)

	// Background gradient (Dark Charcoal)
	dc.SetColor(color.RGBA{18, 18, 24, 255})
	dc.Clear()

	// Subtle premium grid
	dc.SetLineWidth(1)
	for i := 0; i < W; i += 60 {
		dc.SetColor(color.RGBA{255, 255, 255, 5})
		dc.DrawLine(float64(i), 0, float64(i), float64(H))
		dc.Stroke()
	}
	for i := 0; i < H; i += 60 {
		dc.SetColor(color.RGBA{255, 255, 255, 5})
		dc.DrawLine(0, float64(i), float64(W), float64(i))
		dc.Stroke()
	}

	tealColor := color.RGBA{0, 212, 170, 255}
	accentColor := color.RGBA{20, 184, 166, 255}

	// Decorative glow behind score
	dc.SetColor(color.RGBA{0, 212, 170, 15})
	dc.DrawCircle(W/2, H/2-40, 200)
	dc.Fill()

	// Top Bar: Branding
	dc.SetColor(color.White)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 28); err != nil {
		dc.LoadFontFace("", 28)
	}
	dc.DrawStringAnchored("NextRole", 60, 60, 0, 0.5)
	dc.SetColor(accentColor)
	dc.DrawStringAnchored("NG", 195, 60, 0, 0.5)

	// Main Score Gauge
	dc.SetColor(color.RGBA{255, 255, 255, 20})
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
		dc.SetColor(color.RGBA{255, 255, 255, 10})
		dc.DrawRoundedRectangle(x-90, y-45, 180, 90, 12)
		dc.Fill()
		
		dc.SetColor(color.RGBA{255, 255, 255, 40})
		if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 14); err != nil { dc.LoadFontFace("", 14) }
		dc.DrawStringAnchored(strings.ToUpper(label), x, y-20, 0.5, 0.5)
		
		dc.SetColor(color.White)
		if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 32); err != nil { dc.LoadFontFace("", 32) }
		dc.DrawStringAnchored(value, x, y+10, 0.5, 0.5)
		
		if subValue != "" {
			dc.SetColor(accentColor)
			if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12); err != nil { dc.LoadFontFace("", 12) }
			dc.DrawStringAnchored(subValue, x, y+30, 0.5, 0.5)
		}
	}

	drawStatBadge(W/2-280, H/2-40, "ATS Score", fmt.Sprintf("%d%%", atsScore), "Readability")
	drawStatBadge(W/2+280, H/2-40, "Keywords", fmt.Sprintf("%d", keywords), "Matches")

	// Status & Role Info
	dc.SetColor(accentColor)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22); err != nil { dc.LoadFontFace("", 22) }
	statusLabel := strings.ToUpper(status)
	if statusLabel == "" { statusLabel = strings.ToUpper(alignment) }
	dc.DrawStringAnchored(statusLabel, W/2, H/2+140, 0.5, 0.5)

	dc.SetColor(color.RGBA{255, 255, 255, 60})
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18); err != nil { dc.LoadFontFace("", 18) }
	dc.DrawStringAnchored(role, W/2, H/2+175, 0.5, 0.5)

	// Footer
	dc.SetColor(color.RGBA{255, 255, 255, 30})
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16); err != nil { dc.LoadFontFace("", 16) }
	dc.DrawStringAnchored("nextrole-ng.vercel.app", 60, H-50, 0, 0.5)
	dc.DrawStringAnchored("Powered by Gemini AI • Made for Nigeria", W-60, H-50, 1, 0.5)

	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Cache-Control", "public, max-age=86400")
	png.Encode(w, dc.Image())
}

func (a *App) renderGenericShareImage(w http.ResponseWriter) {
	const W, H = 1200, 630
	dc := gg.NewContext(W, H)

	// Background: Dark Deep Navy
	dc.SetColor(color.RGBA{10, 10, 18, 255})
	dc.Clear()

	// Abstract premium background elements
	dc.SetColor(color.RGBA{0, 212, 170, 5})
	for i := 0; i < 10; i++ {
		dc.DrawCircle(float64(mrand.Intn(W)), float64(mrand.Intn(H)), float64(mrand.Intn(300)))
		dc.Fill()
	}

	accentColor := color.RGBA{0, 212, 170, 255}

	// Center Branding
	dc.SetColor(color.White)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 80); err != nil { dc.LoadFontFace("", 80) }
	dc.DrawStringAnchored("NextRole", W/2-40, H/2-40, 0.5, 0.5)
	dc.SetColor(accentColor)
	dc.DrawStringAnchored("NG", W/2+185, H/2-40, 0.5, 0.5)

	dc.SetColor(color.RGBA{255, 255, 255, 60})
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 28); err != nil { dc.LoadFontFace("", 28) }
	dc.DrawStringAnchored("AI-Powered CV Optimization for Nigeria", W/2, H/2+40, 0.5, 0.5)

	// Feature line
	dc.SetColor(color.RGBA{255, 255, 255, 20})
	dc.SetLineWidth(2)
	dc.DrawLine(W/2-300, H/2+100, W/2+300, H/2+100)
	dc.Stroke()

	// Bottom URL
	dc.SetColor(accentColor)
	if err := dc.LoadFontFace("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18); err != nil { dc.LoadFontFace("", 18) }
	dc.DrawStringAnchored("nextrole-ng.vercel.app", W/2, H-80, 0.5, 0.5)

	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Cache-Control", "public, max-age=86400")
	png.Encode(w, dc.Image())
}

func cleanupOldShares() {
	supabaseURL := os.Getenv("SUPABASE_URL")
	supabaseKey := os.Getenv("SUPABASE_KEY")
	if supabaseURL == "" || supabaseKey == "" {
		return
	}

	// Calculate 7 days ago in RFC3339
	cutoff := time.Now().AddDate(0, 0, -7).Format(time.RFC3339)
	url := supabaseURL + "/rest/v1/share_records?created_at=lt." + cutoff

	req, err := http.NewRequest("DELETE", url, nil)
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

		resp, err := sharedHTTPClient.Do(req)
		if err != nil {
			log.Printf("Supabase GET error: %v", err)
			http.Error(w, "Supabase communication error", http.StatusInternalServerError)
			return
		}
		
		bodyBytes, _ := io.ReadAll(resp.Body)
		defer resp.Body.Close()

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
			
			if c, ok := rec["usage_count"].(float64); ok { result.UsageCount = int(c) }
			if l, ok := rec["usage_limit"].(float64); ok && l > 0 { result.UsageLimit = int(l) }
			if u, ok := rec["unlocked_by_feedback"].(bool); ok { result.UnlockedByFeedback = u }
			if f, ok := rec["feedback"].(string); ok { result.Feedback = f }
			if n, ok := rec["name"].(string); ok { result.Name = n }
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
		fetchURL := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=*", supabaseURL, uReq.UserID)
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
				if c, ok := rec["usage_count"].(float64); ok { current.UsageCount = int(c) }
				if l, ok := rec["usage_limit"].(float64); ok { current.UsageLimit = int(l) }
				if u, ok := rec["unlocked_by_feedback"].(bool); ok { current.UnlockedByFeedback = u }
				if f, ok := rec["feedback"].(string); ok { current.Feedback = f }
				if n, ok := rec["name"].(string); ok { current.Name = n }
				if lr, ok := rec["last_role"].(string); ok { current.LastRole = lr }
				if ls, ok := rec["last_score"].(float64); ok { v := int(ls); current.LastScore = &v }
				if la, ok := rec["last_alignment"].(string); ok { current.LastAlignment = la }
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
		uReqPost.Header.Set("apikey", supabaseKey)
		uReqPost.Header.Set("Authorization", "Bearer "+supabaseKey)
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

func extractTextFallback(buf []byte) (string, error) {
	pdfReader, err := pdf.NewReader(bytes.NewReader(buf), int64(len(buf)))
	if err != nil {
		return "", err
	}
	b, err := pdfReader.GetPlainText()
	if err != nil {
		return "", err
	}
	extractedBytes, err := io.ReadAll(b)
	if err != nil {
		return "", err
	}
	text := strings.TrimSpace(string(extractedBytes))

	// Technical Fix: Scan raw PDF buffer for hidden LinkedIn URLs
	urlRe := regexp.MustCompile(`(?:https?://)?(?:www\.)?(?:linkedin\.com|github\.com)/[^\s"()<>]+`)
	links := urlRe.FindAllString(string(buf), -1)
	if len(links) > 0 {
		text += "\n[Metadata Links: " + strings.Join(links, " ") + "]"
	}

	if len(text) < 200 {
		return "", fmt.Errorf("insufficient text extracted")
	}
	return text, nil
}

// extractDocxText is a lightweight native Go DOCX to text extractor.
func extractDocxText(buf []byte) (string, error) {
	reader, err := zip.NewReader(bytes.NewReader(buf), int64(len(buf)))
	if err != nil {
		return "", err
	}
	var docContent string
	for _, f := range reader.File {
		if f.Name == "word/document.xml" {
			rc, err := f.Open()
			if err != nil {
				return "", err
			}
			defer rc.Close()
			content, _ := io.ReadAll(rc)
			docContent = string(content)
			break
		}
	}
	if docContent == "" {
		return "", fmt.Errorf("could not find word/document.xml")
	}
	// Strip XML tags and unescape basic entities
	re := regexp.MustCompile("<[^>]*>")
	text := re.ReplaceAllString(docContent, " ")
	text = strings.ReplaceAll(text, "&amp;", "&")
	text = strings.ReplaceAll(text, "&lt;", "<")
	text = strings.ReplaceAll(text, "&gt;", ">")
	text = strings.ReplaceAll(text, "&quot;", "\"")
	text = strings.ReplaceAll(text, "&apos;", "'")
	
	// Clean up whitespace
	spaceRe := regexp.MustCompile(`\s+`)
	text = strings.TrimSpace(spaceRe.ReplaceAllString(text, " "))

	// Technical Fix: Scan for raw URLs in the XML attributes to capture hidden hyperlinks (like LinkedIn)
	urlRe := regexp.MustCompile(`(?:https?://)?(?:www\.)?(?:linkedin\.com|github\.com)/[^\s"()<>]+`)
	links := urlRe.FindAllString(docContent, -1)
	if len(links) > 0 {
		text += "\n[Metadata Links: " + strings.Join(links, " ") + "]"
	}
	
	return text, nil
}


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
	ctx := r.Context()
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
		rlURL := fmt.Sprintf("%s/rest/v1/ip_rate_limits?ip=eq.%s&select=*", supabaseURL, clientIP)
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
			"ip": clientIP,
			"request_count": currentCount + 1,
		}
		if currentCount == 0 {
			data["last_request_at"] = time.Now().Format(time.RFC3339)
		}
		body, _ := json.Marshal(data)
		upReq, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
		upReq.Header.Set("apikey", supabaseKey)
		upReq.Header.Set("Authorization", "Bearer "+supabaseKey)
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

		// Apply referral logic atomically if this is a completely new user
		if !limited && referredBy != "" && referredBy != userID && supabaseURL != "" && supabaseKey != "" {
			rlURL := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=usage_count", supabaseURL, userID)
			req, _ := http.NewRequest("GET", rlURL, nil)
			req.Header.Set("apikey", supabaseKey)
			req.Header.Set("Authorization", "Bearer "+supabaseKey)
			resp, err := sharedHTTPClient.Do(req)
			if err == nil && resp.StatusCode == 200 {
				var records []map[string]interface{}
				json.NewDecoder(resp.Body).Decode(&records)
				// User doesn't exist yet, OR usage count is exactly 0
				if len(records) == 0 || records[0]["usage_count"].(float64) == 0 {
					// Trigger RPC to give referrer 2 credits
					rpcURL := fmt.Sprintf("%s/rest/v1/rpc/apply_referral", supabaseURL)
					rpcData := map[string]string{"referrer_id": referredBy}
					rpcBody, _ := json.Marshal(rpcData)
					rpcReq, _ := http.NewRequest("POST", rpcURL, bytes.NewBuffer(rpcBody))
					rpcReq.Header.Set("apikey", supabaseKey)
					rpcReq.Header.Set("Authorization", "Bearer "+supabaseKey)
					rpcReq.Header.Set("Content-Type", "application/json")
					sharedHTTPClient.Do(rpcReq)
				}
			}
			if resp != nil {
				resp.Body.Close()
			}
		}
	}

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
	var cvFileRef *genai.File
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

		mimeType := "application/pdf"
		if strings.HasSuffix(strings.ToLower(header.Filename), ".docx") {
			mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
		}

		// Special Handling for DOCX: extract text locally if needed
		if strings.HasSuffix(strings.ToLower(header.Filename), ".docx") {
			log.Printf("[DOCX-PREPROCESS] Extracting text from DOCX locally")
			extractedText, err = extractDocxText(buf)
			if err == nil {
				log.Printf("[DOCX-PREPROCESS] Local extraction successful (length: %d)", len(extractedText))
				// We have the text, so we don't strictly need the Files API upload for DOCX
			} else {
				log.Printf("[DOCX-PREPROCESS] Local extraction failed: %v — attempting Gemini upload anyway", err)
			}
		}

		// Only upload to Gemini if we didn't already extract text, or if it's a PDF
		if extractedText == "" {
			uploadedFile, err := a.genaiClient.UploadFile(ctx,
				"",
				bytes.NewReader(buf),
				&genai.UploadFileOptions{
					MIMEType:    mimeType,
					DisplayName: "document",
				},
			)
			if err != nil {
				log.Printf("[UPLOAD-FAILED] Gemini file upload failed: %v", err)
				// Fallback for PDF
				extractedText, err = extractTextFallback(buf)
				if err != nil {
					// Establish SSE Stream briefly to send error
					w.Header().Set("Content-Type", "text/event-stream")
					w.Header().Set("Cache-Control", "no-cache")
					w.Header().Set("Connection", "keep-alive")
					flusher, ok := w.(http.Flusher)
					if ok {
						sendSSE(w, flusher, "error", map[string]string{
							"message": "Could not read your document. Please try pasting your CV text instead.",
						})
					}
					return
				}
			} else {
				defer a.genaiClient.DeleteFile(ctx, uploadedFile.Name)
				cvFileRef = uploadedFile
			}
		}
	}

	if cvFileRef != nil {
		log.Printf("[INPUT] Using Gemini multimodal document extraction")
	} else if strings.TrimSpace(cvText) != "" {
		log.Printf("[INPUT] Using pasted CV text")
	} else {
		log.Printf("[INPUT] Using dslipak fallback text extraction")
	}

	// Quality Check (only for text-based path)
	if cvFileRef == nil {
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
		var hashInput string
		if cvFileRef != nil {
			// for PDFs uploaded directly to Gemini
			hashInput = fmt.Sprintf("%x_%s_%s", sha256.Sum256(buf), jobDescription, targetRole)
		} else {
			hashInput = fmt.Sprintf("%x_%s_%s", sha256.Sum256([]byte(extractedText)), jobDescription, targetRole)
		}
		hashKey = fmt.Sprintf("%x", sha256.Sum256([]byte(hashInput)))

		cacheURL := fmt.Sprintf("%s/rest/v1/analysis_cache?hash_key=eq.%s&select=*", supabaseURL, hashKey)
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
							log.Printf("[CACHE HIT] Found valid cached analysis for hash %s", hashKey)
							sendSSE(w, flusher, "phase1_complete", nil)
							sendSSE(w, flusher, "phase2_complete", cachedAnalysis)
							sendSSE(w, flusher, "done", map[string]bool{"complete": true})
							return
						}
					}
				}
			}
		}
	}
	// --- END CACHE CHECK ---

	// Keep-alive heartbeat to prevent timeouts (Render/Vercel)
	stopHeartbeat := make(chan bool)
	go func() {
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				fmt.Fprintf(w, ": keep-alive\n\n")
				flusher.Flush()
			case <-stopHeartbeat:
				return
			case <-r.Context().Done():
				return
			}
		}
	}()
	defer close(stopHeartbeat)

	// Call Gemini for analysis (now streams Phase 1 internally)
	analysis, err := a.analyzeCV(r.Context(), extractedText, cvFileRef, jobDescription, targetRole, w, flusher)
	if err != nil {
		log.Printf("AI analysis failed: %v", err)
		sendSSE(w, flusher, "error", map[string]string{
			"message": "Failed to process CV. Please try again.",
		})
		return
	}

	// SSE: Stream Final Phase 2 Results
	sendSSE(w, flusher, "phase2_complete", analysis)

	// Save to cache
	if supabaseURL != "" && supabaseKey != "" && hashKey != "" {
		upsertURL := fmt.Sprintf("%s/rest/v1/analysis_cache", supabaseURL)
		data := map[string]interface{}{
			"hash_key":      hashKey,
			"response_json": analysis,
		}
		body, _ := json.Marshal(data)
		upReq, _ := http.NewRequest("POST", upsertURL, bytes.NewBuffer(body))
		upReq.Header.Set("apikey", supabaseKey)
		upReq.Header.Set("Authorization", "Bearer "+supabaseKey)
		upReq.Header.Set("Content-Type", "application/json")
		upReq.Header.Set("Prefer", "resolution=merge-duplicates")
		sharedHTTPClient.Do(upReq)
	}

	// SSE: Signal Completion
	sendSSE(w, flusher, "done", map[string]bool{"complete": true})

	// Save results to Supabase usage record
	if userID != "" {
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
			req.Header.Set("Authorization", "Bearer "+supabaseKey)
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("Prefer", "resolution=merge-duplicates")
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

			// Referral System logic
			if referredBy != "" && !strings.HasPrefix(userID, referredBy) {
				urlUser := fmt.Sprintf("%s/rest/v1/usage_tracking?user_id=eq.%s&select=usage_count", supabaseURL, userID)
				reqU, _ := http.NewRequest("GET", urlUser, nil)
				reqU.Header.Set("apikey", supabaseKey)
				reqU.Header.Set("Authorization", "Bearer "+supabaseKey)
				respU, err := sharedHTTPClient.Do(reqU)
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
							respR, err := sharedHTTPClient.Do(reqR)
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
}

func (a *App) adminLoginHandler(w http.ResponseWriter, r *http.Request) {
	if a.setCORS(w, r) {
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var body struct {
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "Invalid body", http.StatusBadRequest)
		return
	}

	adminKey := os.Getenv("ADMIN_KEY")
	if adminKey == "" || body.Password != adminKey {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{"error": "invalid_password"})
		return
	}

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
	uReqPost.Header.Set("Authorization", "Bearer "+supabaseKey)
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

	totalUsers := 0
	totalAnalyses := 0
	totalReferrals := 0
	usersAtLimit := 0
	feedbackSubmissions := 0
	newUsers7d := 0
	totalScore := 0
	scoreCount := 0
	roleDist := make(map[string]int)
	alignDist := make(map[string]int)
	alignDist["strong"] = 0
	alignDist["moderate"] = 0
	alignDist["weak"] = 0

	sevendaysago := time.Now().Add(-7 * 24 * time.Hour)

	urlGeneric := fmt.Sprintf("%s/rest/v1/usage_tracking?select=user_id,usage_count,usage_limit,feedback,created_at,last_role,last_score,last_alignment,referral_count", supabaseURL)
	genReq, _ := http.NewRequest("GET", urlGeneric, nil)
	genReq.Header.Set("apikey", supabaseKey)
	genReq.Header.Set("Authorization", "Bearer "+supabaseKey)
	genResp, _ := sharedHTTPClient.Do(genReq)

	if genResp != nil && genResp.StatusCode < 400 {
		var records []map[string]interface{}
		json.NewDecoder(genResp.Body).Decode(&records)
		genResp.Body.Close()

		totalUsers = len(records)
		for _, rec := range records {
			if count, ok := rec["usage_count"].(float64); ok {
				totalAnalyses += int(count)
			}
			if refCount, ok := rec["referral_count"].(float64); ok {
				totalReferrals += int(refCount)
			}
			limit := 2
			if l, ok := rec["usage_limit"].(float64); ok && l > 0 {
				limit = int(l)
			}
			if count, ok := rec["usage_count"].(float64); ok && int(count) >= limit {
				usersAtLimit++
			}
			if f, ok := rec["feedback"].(string); ok && f != "" {
				feedbackSubmissions++
			}
			if ca, ok := rec["created_at"].(string); ok {
				t, err := time.Parse(time.RFC3339Nano, ca)
				if err == nil && t.After(sevendaysago) {
					newUsers7d++
				}
			}
			if role, ok := rec["last_role"].(string); ok && role != "" {
				roleDist[role]++
			}
			if score, ok := rec["last_score"].(float64); ok && score > 0 {
				totalScore += int(score)
				scoreCount++
			}
			if align, ok := rec["last_alignment"].(string); ok && align != "" {
				alignDist[strings.ToLower(align)]++
			}
		}
	}

	avgScore := 0
	if scoreCount > 0 {
		avgScore = totalScore / scoreCount
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"total_users":            totalUsers,
		"total_analyses":         totalAnalyses,
		"users_at_limit":         usersAtLimit,
		"feedback_submissions":   feedbackSubmissions,
		"new_users_7d":           newUsers7d,
		"role_distribution":      roleDist,
		"avg_match_score":        avgScore,
		"alignment_distribution": alignDist,
		"total_referrals":        totalReferrals,
	})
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
	insertReq.Header.Set("Authorization", "Bearer "+supabaseKey)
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

func main() {
	multiWriter := io.MultiWriter(os.Stdout, appLogBuffer)
	log.SetOutput(multiWriter)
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

	// Start background cleanup for share records
	go func() {
		for {
			cleanupOldShares()
			time.Sleep(24 * time.Hour)
		}
	}()

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status": "healthy", "service": "nextrole-ng"}`))
	})
	http.HandleFunc("/process", app.processHandler)
	http.HandleFunc("/usage", app.usageHandler)
	http.HandleFunc("/share", app.shareHandler)
	http.HandleFunc("/v/", app.shareRedirectHandler)
	http.HandleFunc("/share-image", app.shareImageHandler)
	http.HandleFunc("/waitlist", app.waitlistHandler)
	http.HandleFunc("/admin/login", app.adminLoginHandler)
	http.HandleFunc("/admin/users", app.adminUsersHandler)
	http.HandleFunc("/admin/grant", app.adminGrantHandler)
	http.HandleFunc("/admin/logs", app.adminLogsHandler)
	http.HandleFunc("/admin/analytics", app.adminAnalyticsHandler)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	if !strings.HasPrefix(port, ":") {
		port = ":" + port
	}

	server := &http.Server{Addr: port}

	go func() {
		log.Printf("Starting server on port %s...\n", port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server failed: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGTERM, syscall.SIGINT)
	<-quit

	log.Println("Shutting down gracefully...")
	ctxShut, cancelShut := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancelShut()
	server.Shutdown(ctxShut)
	log.Println("Server stopped")
}
