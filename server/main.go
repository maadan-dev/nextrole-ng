package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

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

func (a *App) analyzeCV(ctx context.Context, extractedText, jobDescription string) (AnalysisResponse, error) {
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

	// Setup concurrency
	var wg sync.WaitGroup
	var extractionResult ExtractionResult
	var analysisResult AnalysisResponse
	var extractErr error
	var analysisErr error

	// 1. PHASE 1: Combined Extraction (CV Facts + JD Keywords)
	wg.Add(1)
	go func() {
		defer wg.Done()
		extractionPrompt := fmt.Sprintf(
			"Extract ALL sections from the CV and key technical terms from the JD.\n\n"+
				"Return ONLY raw JSON:\n"+
				"{\n"+
				"  \"contact\": {\n"+
				"    \"name\": \"string\", \"title\": \"string\", \"location\": \"string\", \"phone\": \"string\", \"email\": \"string\", \"portfolio\": \"string\", \"linkedin\": \"string\"\n"+
				"  },\n"+
				"  \"roles\": [\n"+
				"    {\"title\": \"string\", \"company\": \"string\", \"duration\": \"string\", \"original_bullets\": [\"string\"]}\n"+
				"  ],\n"+
				"  \"education\": [\n"+
				"    {\n"+
				"      \"institution\": \"string\", \n"+
				"      \"degree\": \"string\", \n"+
				"      \"start_date\": \"string\", \n"+
				"      \"end_date\": \"string\", \n"+
				"      \"grade\": \"string (Exact classification, e.g. 'Second Class Upper' or '3.50/5.00' - return empty string if not found, NEVER null)\",\n"+
				"      \"coursework\": [\"string\"]\n"+
				"    }\n"+
				"  ],\n"+
				"  \"certifications\": [\"string\"],\n"+
				"  \"projects\": [\n"+
				"    {\"name\": \"string\", \"description\": \"string\", \"tech_stack\": [\"string\"], \"link\": \"string\"}\n"+
				"  ],\n"+
				"  \"achievements\": [only results that have numbers attached in the CV],\n"+
				"  \"tools\": [only tools/software explicitly named in the CV],\n"+
				"  \"numbers\": [every number mentioned and what it refers to in the CV],\n"+
				"  \"top_keywords\": \"comma-separated list of top 5 critical technical keywords from the JD\"\n"+
				"}\n\n"+
				"--- CV ---\n%s\n\n--- JD ---\n%s",
			extractedText, jobDescription,
		)

		modelExtraction := setupModel(GeminiModel, true)
		respExtraction, err := generateWithRetry(modelExtraction, extractionPrompt)
		if err != nil {
			extractErr = fmt.Errorf("extraction phase API error: %w", err)
			return
		}

		if len(respExtraction.Candidates) > 0 {
			var extractionRaw string
			for _, part := range respExtraction.Candidates[0].Content.Parts {
				if text, ok := part.(genai.Text); ok {
					extractionRaw += string(text)
				}
			}
			if err := json.Unmarshal([]byte(extractionRaw), &extractionResult); err != nil {
				extractErr = fmt.Errorf("failed to parse Extraction JSON: %w", err)
			}
		} else {
			extractErr = fmt.Errorf("no candidates returned from extraction")
		}
	}()

	// 2. PHASE 2: Core Analysis
	wg.Add(1)
	go func() {
		defer wg.Done()
		analysisPrompt := fmt.Sprintf(
			"Analyze the CV against the JD.\n\n"+
				"OUTPUT ONLY A RAW JSON OBJECT. DO NOT INCLUDE ANY CHAT OR MARKDOWN BACKTICKS.\n"+
				"{\n"+
				"  \"is_cv\": bool,\n"+
				"  \"match_score\": int (0-100),\n"+
				"  \"ats_readability_score\": int (0-100),\n"+
				"  \"matched_keywords\": [string],\n"+
				"  \"missing_keywords\": [string],\n"+
				"  \"gaps_analysis\": string,\n"+
				"  \"skills_to_add\": [string],\n"+
				"  \"honest_advice\": string\n"+
				"}\n\n"+
				"CRITICAL CONSTRAINT - THIS OVERRIDES ALL OTHER INSTRUCTIONS:\n\n"+
				"You are FORBIDDEN from introducing any tool, system, skill, or activity \n"+
				"that does not explicitly appear in the CV text below.\n\n"+
				"If the CV does not mention CRM — you cannot write CRM.\n"+
				"If the CV does not mention calls — you cannot write call handling.\n"+
				"If the CV does not mention sales — you cannot write lead generation.\n\n"+
				"When the CV lacks evidence for a JD requirement, write the bullet around \n"+
				"what IS in the CV that is most transferable. Do not label it with the JD's \n"+
				"terminology unless the CV uses that terminology.\n\n"+
				"Violating this rule produces a CV that will get the candidate caught in \n"+
				"an interview and blacklisted. That outcome is worse than a lower match score.\n\n"+
				"BEFORE writing each bullet, ask yourself: \"Is this activity literally in the CV?\" \n"+
				"If no — rewrite without it.\n\n"+
				"--- CV ---\n%s\n\n--- JD ---\n%s\n",
			extractedText, jobDescription,
		)

		modelAnalysis := setupModel(GeminiModel, true)
		respAnalysis, err := generateWithRetry(modelAnalysis, analysisPrompt)
		if err != nil {
			analysisErr = fmt.Errorf("analysis phase API error: %w", err)
			return
		}

		var analysisRaw string
		if len(respAnalysis.Candidates) > 0 {
			for _, part := range respAnalysis.Candidates[0].Content.Parts {
				if text, ok := part.(genai.Text); ok {
					analysisRaw += string(text)
				}
			}
		}
		analysisRaw = strings.TrimSpace(analysisRaw)

		if err := json.Unmarshal([]byte(analysisRaw), &analysisResult); err != nil {
			analysisErr = fmt.Errorf("failed to parse analysis JSON. Raw: %s Error: %w", analysisRaw, err)
		}
	}()

	// Wait for both phases to complete
	wg.Wait()

	if extractErr != nil {
		log.Printf("Extraction failed: %v", extractErr)
	}
	if analysisErr != nil {
		return finalAnalysis, fmt.Errorf("analysis failed: %v", analysisErr)
	}

	// Transfer results
	finalAnalysis = analysisResult
	cvFacts := extractionResult.CVFacts
	keywordsRaw := extractionResult.TopKeywords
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
			"--- JD ---\n%s\n",
		rolesSummary,
		missingKeywordsStr,
		keywordsRaw,
		rolesSummary,
		strings.Join(cvFacts.Achievements, "; "),
		strings.Join(cvFacts.Tools, ", "),
		strings.Join(cvFacts.Numbers, ", "),
		extractedText, jobDescription,
	)

	modelRewrite := setupModel(GeminiModel, true)
	respRewrite, err := generateWithRetry(modelRewrite, rewritePrompt)
	if err != nil {
		log.Printf("Rewriting phase failed: %v", err)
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
		log.Printf("Failed to parse rewrite JSON:\n%s\nError: %v", rewriteRaw, err)
	} else {
		finalAnalysis.ImprovedBulletPoints = rewritePart.ImprovedBulletPoints
		finalAnalysis.TailoredSummary = rewritePart.TailoredSummary
	}

	finalAnalysis.CVFacts = cvFacts

	return finalAnalysis, nil
}

func (a *App) processHandler(w http.ResponseWriter, r *http.Request) {
	// Enable CORS
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, PUT, DELETE")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin")

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Only POST method is allowed", http.StatusMethodNotAllowed)
		return
	}

	// Parse multipart form
	err := r.ParseMultipartForm(10 << 20) // 10 MB limit
	if err != nil {
		http.Error(w, "Failed to parse multipart form", http.StatusBadRequest)
		return
	}

	// Capture the Job Description from the form
	jobDescription := r.FormValue("job_description")

	file, _, err := r.FormFile("file") // Assuming the file field is named 'file'
	if err != nil {
		http.Error(w, "Missing 'file' field in form", http.StatusBadRequest)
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
	extractedText := string(extractedTextBytes)

	// Call Gemini for analysis
	analysis, err := a.analyzeCV(r.Context(), extractedText, jobDescription)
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
