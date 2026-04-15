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

type AnalysisResponse struct {
	IsCV                 bool             `json:"is_cv"`
	MatchScore           int              `json:"match_score"`
	ATSReadabilityScore  int              `json:"ats_readability_score"`
	MatchedKeywords      []string         `json:"matched_keywords"`
	MissingKeywords      []string         `json:"missing_keywords"`
	GapsAnalysis         string           `json:"gaps_analysis"`
	ImprovedBulletPoints []ImprovedBullet `json:"improved_bullet_points"`
	TailoredSummary      string           `json:"tailored_summary"`
	SkillsToAdd          []string         `json:"skills_to_add"`
	HonestAdvice         string           `json:"honest_advice"`
	CVFacts              CVFacts          `json:"cv_facts"`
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
	Contact        CVContact   `json:"contact"`
	Roles          []CVRole    `json:"roles"`
	Achievements   []string    `json:"achievements"`
	Tools          []string    `json:"tools"`
	Numbers        []string    `json:"numbers"`
	Education      []Education `json:"education"`
	Certifications []string    `json:"certifications"`
	Projects       []Project   `json:"projects"`
}

type ExtractionResult struct {
	CVFacts
	TopKeywords string `json:"top_keywords"`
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

	// Combine Phase 1 & 2 into a single Intelligence Phase to save time
	type IntelligenceResult struct {
		ExtractionResult
		AnalysisResponse
	}

	var intelResult IntelligenceResult
	intelPrompt := fmt.Sprintf(
		"Perform a complete CV intelligence scan.\n\n"+
			"OUTPUT ONLY RAW JSON:\n"+
			"{\n"+
			"  \"contact\": {\"name\": \"\", \"title\": \"\", \"location\": \"\", \"phone\": \"\", \"email\": \"\", \"portfolio\": \"\", \"linkedin\": \"\"},\n"+
			"  \"roles\": [{\"title\": \"\", \"company\": \"\", \"duration\": \"\", \"original_bullets\": [\"\"]}],\n"+
			"  \"education\": [{\"institution\": \"\", \"degree\": \"\", \"start_date\": \"\", \"end_date\": \"\", \"grade\": \"\", \"coursework\": [\"\"]}],\n"+
			"  \"certifications\": [\"\"],\n"+
			"  \"projects\": [{\"name\": \"\", \"description\": \"\", \"tech_stack\": [\"\"], \"link\": \"\"}],\n"+
			"  \"achievements\": [], \"tools\": [], \"numbers\": [], \n"+
			"  \"top_keywords\": \"comma-separated list of top 5 critical technical keywords from the JD\",\n"+
			"  \"is_cv\": bool,\n"+
			"  \"match_score\": int, \"ats_readability_score\": int,\n"+
			"  \"matched_keywords\": [], \"missing_keywords\": [],\n"+
			"  \"gaps_analysis\": \"\", \"skills_to_add\": [], \"honest_advice\": \"\"\n"+
			"}\n\n"+
			"CRITICAL EXTRACTION RULE: Extract the candidate's full name exactly as written at the top of the CV — preserve exact spelling, capitalisation, and spacing. Do not modify, correct, or reformat the name in any way.\n\n"+
			"CRITICAL EXTRACTION RULE: For tools and software, only extract specifically named tools (e.g. Figma, Photoshop, Canva). If a tool category is mentioned without a specific name, omit it entirely rather than writing (Unspecified).\n\n"+
			"--- CV ---\n%s\n\n--- JD ---\n%s",
		extractedText, jobDescription,
	)

	modelIntel := setupModel(GeminiModel, true)
	
	log.Printf("[PHASE-1/2-INTELLIGENCE] Starting extraction and analysis...")
	respIntel, err := generateWithRetry(modelIntel, intelPrompt)
	if err != nil {
		log.Printf("[PHASE-1/2-INTELLIGENCE] FAILED: %v", err)
		return finalAnalysis, fmt.Errorf("intelligence phase failed: %w", err)
	}

	if len(respIntel.Candidates) > 0 {
		var intelRaw string
		for _, part := range respIntel.Candidates[0].Content.Parts {
			if text, ok := part.(genai.Text); ok {
				intelRaw += string(text)
			}
		}
		if err := json.Unmarshal([]byte(intelRaw), &intelResult); err != nil {
			log.Printf("[PHASE-1/2-INTELLIGENCE] JSON PARSING FAILED: %v\nRaw Output: %s", err, intelRaw)
			return finalAnalysis, fmt.Errorf("failed to parse Intelligence JSON: %w", err)
		}
		log.Printf("[PHASE-1/2-INTELLIGENCE] SUCCESS")
	}

	// Unpack phase 1/2 results
	finalAnalysis = intelResult.AnalysisResponse
	cvFacts := intelResult.ExtractionResult.CVFacts
	keywordsRaw := intelResult.ExtractionResult.TopKeywords
	if keywordsRaw == "" {
		keywordsRaw = "Customer Service, Communication, Mathematics, Problem Solving, CRM" // Fallback
	}

	missingKeywordsStr := strings.Join(finalAnalysis.MissingKeywords, ", ")
	if missingKeywordsStr == "" {
		missingKeywordsStr = "None"
	}

	var rolesContext []string
	for _, r := range cvFacts.Roles {
		rolesContext = append(rolesContext, fmt.Sprintf("%s @ %s", r.Title, r.Company))
	}
	rolesSummary := strings.Join(rolesContext, ", ")

	// 3. PHASE 3: Strict Rewriting
	rewritePrompt := fmt.Sprintf(
		"Your only job is rewriting bullet points and the professional summary.\n\n"+
			"OUTPUT ONLY A RAW JSON OBJECT. DO NOT INCLUDE ANY CHAT OR MARKDOWN BACKTICKS:\n"+
			"{\n"+
			"  \"improved_bullet_points\": [\n"+
			"    {\"role\": \"string (exact match from Roles list provided below)\", \"bullet\": \"string\"}\n"+
			"  ],\n"+
			"  \"tailored_summary\": \"string\"\n"+
			"}\n\n"+
			"AVAILABLE ROLES (pick from this list only): %s\n\n"+
			"MISSING KEYWORDS: %s\n\n"+
			"These keywords are MISSING from the CV. This means the candidate \n"+
			"does NOT have this experience. You are FORBIDDEN from using any \n"+
			"word from the MISSING KEYWORDS list inside improved_bullet_points.\n"+
			"If a bullet requires one of these words to make sense, skip that \n"+
			"bullet and write about something else from the CV instead.\n\n"+
			"BULLET POINT RULES:\n"+
			"1. Write exactly 5 bullets\n"+
			"2. Every bullet MUST follow strict APR: Action verb + specifically what you did + measurable result\n"+
			"3. Use CV numbers exactly. If none, use volume/scope (e.g. \"team of 40\") only if inferable.\n"+
			"4. Max 20 words per bullet\n"+
			"5. Every bullet must include at least one word from these JD keywords: %s\n"+
			"6. Start each bullet with: Managed, Resolved, Analyzed, Delivered, Processed, Tracked, or Coordinated\n\n"+
			"BANNED: dynamic, leveraging, fostering, effectively, various, ensured, sought.\n\n"+
			"SUMMARY RULES:\n"+
			"- Exactly 50 words\n"+
			"- Structure: [Job title] + [strongest credential] + [one CV number] + [specific value]\n"+
			"- Mention Mathematics background as a differentiator if applicable\n\n"+
			"CRITICAL CONSTRAINT - THIS OVERRIDES ALL OTHER INSTRUCTIONS:\n\n"+
			"You may ONLY use facts from this verified list. \n"+
			"The full CV is provided for context only — do not introduce \n"+
			"anything from it that doesn't appear in the facts list.\n\n"+
			"VERIFIED FACTS:\n"+
			"Roles: %s\n"+
			"Achievements: %s  \n"+
			"Tools: %s\n"+
			"Numbers: %s\n\n"+
			"CONTEXT ONLY (do not source new facts from here):\n"+
			"--- CV ---\n%s\n"+
			"--- JD ---\n%s\n\n"+
			"--- ROLE CONTEXT RULES (STRICTLY APPLY THESE TO YOUR OUTPUT) ---\n%s\n",
		rolesSummary,
		missingKeywordsStr,
		keywordsRaw,
		rolesSummary,
		strings.Join(cvFacts.Achievements, "; "),
		strings.Join(cvFacts.Tools, ", "),
		strings.Join(cvFacts.Numbers, ", "),
		extractedText, jobDescription, getRoleContext(targetRole),
	)

	modelRewrite := setupModel(GeminiModel, true)
	
	log.Printf("[PHASE-3-REWRITE] Starting strict rewriting...")
	respRewrite, err := generateWithRetry(modelRewrite, rewritePrompt)
	if err != nil {
		log.Printf("[PHASE-3-REWRITE] FAILED: %v", err)
		return finalAnalysis, nil // Return what we have if rewriting fails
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
	var rewritePart struct {
		ImprovedBulletPoints []ImprovedBullet `json:"improved_bullet_points"`
		TailoredSummary      string           `json:"tailored_summary"`
	}
	if err := json.Unmarshal([]byte(rewriteRaw), &rewritePart); err != nil {
		log.Printf("[PHASE-3-REWRITE] JSON PARSING FAILED: %v\nRaw Output: %s", err, rewriteRaw)
	} else {
		log.Printf("[PHASE-3-REWRITE] SUCCESS")
		finalAnalysis.ImprovedBulletPoints = rewritePart.ImprovedBulletPoints
		finalAnalysis.TailoredSummary = rewritePart.TailoredSummary
	}

	finalAnalysis.CVFacts = cvFacts

	return finalAnalysis, nil
}

func (a *App) processHandler(w http.ResponseWriter, r *http.Request) {
	// Enable CORS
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
