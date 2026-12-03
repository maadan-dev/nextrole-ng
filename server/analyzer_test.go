package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

type scriptedGroqResponse struct {
	status int
	body   string
}

func wrapGroqContent(content string) scriptedGroqResponse {
	b, _ := json.Marshal(GroqChatResponse{
		ID: "chatcmpl-mock",
		Choices: []GroqChatChoice{
			{Message: GroqMessage{Role: "assistant", Content: content}},
		},
	})
	return scriptedGroqResponse{status: http.StatusOK, body: string(b)}
}

// newMockGroqServer returns a local httptest.Server that replays scripted responses in order
// and records every decoded GroqChatRequest for assertion.
func newMockGroqServer(t *testing.T, responses []scriptedGroqResponse) (*httptest.Server, *[]GroqChatRequest) {
	t.Helper()
	var mu sync.Mutex
	var recorded []GroqChatRequest
	idx := 0

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req GroqChatRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("failed to decode mock groq request: %v", err)
		}

		mu.Lock()
		recorded = append(recorded, req)
		cur := idx
		idx++
		mu.Unlock()

		if cur >= len(responses) {
			t.Errorf("unexpected extra Groq call #%d", cur+1)
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		resp := responses[cur]
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(resp.status)
		_, _ = w.Write([]byte(resp.body))
	}))
	return srv, &recorded
}

func samplePhase1JSON() string {
	return `{
  "is_cv": true,
  "contact": {
    "name": "Chidi Okafor",
    "title": "Backend Engineer",
    "location": "Lagos, Nigeria",
    "phone": "+2348012345678",
    "email": "chidi@example.com",
    "portfolio": "https://chidi.dev",
    "linkedin": "https://linkedin.com/in/chidi-okafor"
  },
  "roles": [
    {
      "title": "Backend Engineer",
      "company": "Paystack",
      "duration": "2022 - Present",
      "original_bullets": ["Built Go payment microservices handling 100k daily requests"]
    },
    {
      "title": "Software Developer (NYSC)",
      "company": "Kuda Bank",
      "duration": "2021 - 2022",
      "original_bullets": ["Maintained PostgreSQL settlement jobs"]
    }
  ],
  "education": [
    {
      "institution": "University of Lagos",
      "degree": "B.Sc. Computer Science",
      "start_date": "2016",
      "end_date": "2020",
      "grade": "Second Class Upper",
      "coursework": ["Algorithms", "Distributed Systems"]
    }
  ],
  "certifications": ["AWS Certified Developer"],
  "projects": [
    {
      "name": "LedgerSync",
      "description": "Automated Naira reconciliation CLI",
      "tech_stack": ["Go", "PostgreSQL"],
      "link": "https://github.com/chidi/ledgersync"
    }
  ],
  "achievements": ["Reduced settlement latency by 35%"],
  "tools": ["Go", "PostgreSQL", "Docker"],
  "numbers": ["100k", 35],
  "top_keywords": "Go, PostgreSQL, Microservices, Docker, Distributed Systems",
  "matched_keywords": ["Go", "PostgreSQL", "Docker"],
  "missing_keywords": ["Kubernetes"],
  "ats_readability_score": 88
}`
}

func samplePhase2JSON() string {
	return `{
  "alignment_level": "strong",
  "risk_flag_count": 1,
  "bullet_quality": "strong",
  "strategy": {
    "target_positioning": "High-throughput FinTech Backend Engineer",
    "narrative_angle": "Reliability and payment-scale Go engineering",
    "seniority_level": "Mid-Level",
    "market_tier": "tier_1",
    "key_strengths": ["Production Go services", "Payment settlement experience"],
    "weak_areas": ["No Kubernetes production exposure"],
    "risk_flags": [{"issue": "Missing Kubernetes experience", "severity": "low"}],
    "repositioning_strategy": "Lead with payment throughput and latency wins in Go.",
    "recommended_action": "proceed",
    "role_omissions": []
  },
  "improved_bullet_points": [
    {"role": "Backend Engineer @ Paystack", "bullet": "Engineered Go payment microservices processing 100k daily requests, cutting settlement latency by 35%."},
    {"role": "Developer at Kuda Bank", "bullet": "Optimized PostgreSQL settlement jobs, improving daily reconciliation reliability across core banking ledgers."}
  ],
  "tailored_summary": "Backend Engineer with production Go and PostgreSQL expertise delivering 35% lower settlement latency across high-volume Nigerian payment systems.",
  "honest_advice": "You are a strong fit for this role because your Paystack Go experience and Kuda Bank PostgreSQL background directly match the core backend stack. Your primary gap is Kubernetes orchestration, which is listed as preferred. Spend two weeks deploying your LedgerSync project on a managed Kubernetes cluster and link the repository before applying."
}`
}

func TestAnalyzeCV_HappyPathAndPromptFlow(t *testing.T) {
	t.Setenv("GROQ_API_KEY", "test-key")

	srv, recorded := newMockGroqServer(t, []scriptedGroqResponse{
		wrapGroqContent(samplePhase1JSON()),
		wrapGroqContent(samplePhase2JSON()),
	})
	defer srv.Close()

	app := &App{
		groqEndpoint:   srv.URL,
		groqHTTPClient: srv.Client(),
		groqRetryDelay: time.Millisecond,
	}

	// Build a >150-word JD to verify Phase 2 JD truncation behavior.
	longJD := strings.Repeat("backend ", 165) + "END_MARKER_BEYOND_150_WORDS"
	cvText := "Chidi Okafor - Backend Engineer at Paystack with Go and PostgreSQL experience."

	rec := httptest.NewRecorder()
	res, err := app.analyzeCV(context.Background(), cvText, longJD, "tech", rec, rec)
	if err != nil {
		t.Fatalf("analyzeCV() unexpected error: %v", err)
	}

	// Verify both stages ran in order.
	if len(*recorded) != 2 {
		t.Fatalf("expected 2 Groq calls (Phase 1 + Phase 2), got %d", len(*recorded))
	}
	phase1UserMsg := (*recorded)[0].Messages[1].Content
	if !strings.Contains(phase1UserMsg, cvText) || !strings.Contains(phase1UserMsg, "END_MARKER_BEYOND_150_WORDS") {
		t.Error("Phase 1 prompt should contain raw CV text and full JD")
	}

	phase2UserMsg := (*recorded)[1].Messages[1].Content
	for _, want := range []string{
		"Backend Engineer @ Paystack",
		"Software Developer (NYSC) @ Kuda Bank",
		"LedgerSync",
		"University of Lagos",
		"[TECHNOLOGY & ENGINEERING ROLE CONTEXT]",
		"[...]",
	} {
		if !strings.Contains(phase2UserMsg, want) {
			t.Errorf("Phase 2 prompt missing expected Phase 1 / role data %q", want)
		}
	}
	if strings.Contains(phase2UserMsg, "END_MARKER_BEYOND_150_WORDS") {
		t.Error("Phase 2 prompt should truncate JD beyond 150 words")
	}

	// Verify Phase 1 SSE event was emitted.
	if !strings.Contains(rec.Body.String(), "event: phase1_complete") {
		t.Errorf("expected SSE phase1_complete event in recorder, got %q", rec.Body.String())
	}

	// Verify structured response fields and deterministic score.
	// kwRatio = 3/4 = 0.75; align="strong"(0.8); bullet="strong"(1.0); riskFlags=1 -> penalty=0.8
	// raw = 0.4*0.75 + 0.3*0.8 + 0.2*1.0 + 0.1*0.8 = 0.30 + 0.24 + 0.20 + 0.08 = 0.82 -> 82
	if !res.IsCV || res.Degraded {
		t.Errorf("IsCV=%v Degraded=%v, want true/false", res.IsCV, res.Degraded)
	}
	if res.CVFacts.Contact.Name != "Chidi Okafor" {
		t.Errorf("Contact.Name = %q, want Chidi Okafor", res.CVFacts.Contact.Name)
	}
	if res.ATSReadabilityScore != 88 {
		t.Errorf("ATSReadabilityScore = %d, want 88", res.ATSReadabilityScore)
	}
	if res.MatchScore != 82 {
		t.Errorf("MatchScore = %d, want 82", res.MatchScore)
	}
	if res.Strategy.Alignment != "strong" {
		t.Errorf("Strategy.Alignment = %q, want strong", res.Strategy.Alignment)
	}
	if res.CandidateStatus != "High Potential" {
		t.Errorf("CandidateStatus = %q, want High Potential", res.CandidateStatus)
	}
	if len(res.ImprovedBulletPoints) != 2 {
		t.Fatalf("len(ImprovedBulletPoints) = %d, want 2", len(res.ImprovedBulletPoints))
	}
	if res.ImprovedBulletPoints[0].RoleIndex != 0 || res.ImprovedBulletPoints[1].RoleIndex != 1 {
		t.Errorf("unexpected bullet RoleIndex mapping: %+v", res.ImprovedBulletPoints)
	}
}

func TestAnalyzeCV_FailureAndDegradation(t *testing.T) {
	t.Run("Phase 1 HTTP 429 fails fast and emits high-demand SSE error", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")
		srv, recorded := newMockGroqServer(t, []scriptedGroqResponse{
			{status: http.StatusTooManyRequests, body: `{"error":{"message":"rate limited"}}`},
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		_, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
		if err == nil || !strings.Contains(err.Error(), "service_busy") {
			t.Fatalf("expected service_busy error, got: %v", err)
		}
		if len(*recorded) != 1 {
			t.Errorf("expected 1 Groq call on 429, got %d", len(*recorded))
		}
		if !strings.Contains(rec.Body.String(), "event: error") || !strings.Contains(rec.Body.String(), "high demand") {
			t.Errorf("expected high-demand SSE error, got: %q", rec.Body.String())
		}
	})

	t.Run("Phase 1 malformed JSON returns parse error without running Phase 2", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")
		srv, recorded := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(`{invalid json from model`),
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		_, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
		if err == nil || !strings.Contains(err.Error(), "failed to parse Phase 1 JSON") {
			t.Fatalf("expected Phase 1 parse error, got: %v", err)
		}
		if len(*recorded) != 1 {
			t.Errorf("expected 1 Groq call, got %d", len(*recorded))
		}
	})

	t.Run("Phase 2 HTTP 500 failure degrades gracefully with Phase 1 facts and fallback summary", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")
		srv, recorded := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			{status: http.StatusInternalServerError, body: "boom 1"},
			{status: http.StatusInternalServerError, body: "boom 2"},
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		res, err := app.analyzeCV(context.Background(), "cv", "jd", "Backend Engineer", rec, rec)
		if err != nil {
			t.Fatalf("expected graceful degradation (err == nil), got: %v", err)
		}
		if len(*recorded) != 3 {
			t.Errorf("expected 3 Groq calls (1 Phase 1 + 2 Phase 2 retries), got %d", len(*recorded))
		}
		if !res.Degraded {
			t.Error("expected Degraded == true")
		}
		if res.CVFacts.Contact.Name != "Chidi Okafor" || res.ATSReadabilityScore != 88 {
			t.Errorf("Phase 1 facts should be preserved on degradation, got: %+v", res.CVFacts.Contact)
		}
		if strings.TrimSpace(res.TailoredSummary) == "" || !strings.Contains(res.TailoredSummary, "Backend Engineer") {
			t.Errorf("expected fallback summary referencing target role, got: %q", res.TailoredSummary)
		}
		if res.MatchScore != 0 {
			t.Errorf("expected MatchScore == 0 on degraded result, got %d", res.MatchScore)
		}
	})

	t.Run("Phase 2 malformed JSON degrades gracefully with Degraded=true", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")
		srv, _ := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(`not valid json at all`),
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		res, err := app.analyzeCV(context.Background(), "cv", "jd", "Backend Engineer", rec, rec)
		if err != nil {
			t.Fatalf("expected nil error on Phase 2 JSON parse failure, got: %v", err)
		}
		if !res.Degraded {
			t.Error("expected Degraded == true")
		}
		if strings.TrimSpace(res.TailoredSummary) == "" {
			t.Error("expected non-empty fallback summary on Phase 2 JSON parse failure")
		}
	})
}

func TestAnalyzeCV_JSONCleaningAndRecovery(t *testing.T) {
	t.Run("strips markdown fences, unwraps Phase 1 array, and recovers top-level executive_summary", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		phase1FencedArray := "```json\n[" + samplePhase1JSON() + "]\n```\nTrailing explanation from model."
		phase2AltSummary := "```json\n" + `{
  "alignment_level": "moderate",
  "risk_flag_count": 0,
  "bullet_quality": "good",
  "strategy": {"recommended_action": "proceed"},
  "improved_bullet_points": [{"role": "Backend Engineer @ Paystack", "bullet": "Delivered Go services."}],
  "tailored_summary": "",
  "executive_summary": "Recovered top-level executive summary for Nigerian FinTech roles.",
  "honest_advice": "This advice is intentionally long enough to avoid triggering the fifteen word minimum fallback check during recovery verification."
}` + "\n```"

		srv, _ := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(phase1FencedArray),
			wrapGroqContent(phase2AltSummary),
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		res, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if res.Degraded {
			t.Fatal("expected non-degraded result")
		}
		if res.CVFacts.Contact.Name != "Chidi Okafor" {
			t.Errorf("failed to unwrap Phase 1 array: Contact.Name = %q", res.CVFacts.Contact.Name)
		}
		if res.TailoredSummary != "Recovered top-level executive summary for Nigerian FinTech roles." {
			t.Errorf("TailoredSummary = %q, want recovered executive_summary", res.TailoredSummary)
		}
	})

	t.Run("recovers nested strategy.professional_summary when top-level summary keys are empty", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		phase2NestedSummary := `{
  "alignment_level": "moderate",
  "risk_flag_count": 0,
  "bullet_quality": "good",
  "strategy": {
    "recommended_action": "proceed",
    "professional_summary": "Recovered nested strategy summary for backend engineering."
  },
  "improved_bullet_points": [],
  "tailored_summary": "   ",
  "honest_advice": "This advice has well over fifteen words so the fallback generator does not overwrite it during this nested summary recovery test."
}`

		srv, _ := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(phase2NestedSummary),
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		res, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if res.TailoredSummary != "Recovered nested strategy summary for backend engineering." {
			t.Errorf("TailoredSummary = %q, want nested strategy.professional_summary", res.TailoredSummary)
		}
	})
}

func TestAnalyzeCV_KeywordDeduplication(t *testing.T) {
	t.Setenv("GROQ_API_KEY", "test-key")

	phase1Overlap := `{
  "is_cv": true,
  "contact": {"name": "Ada Obi"},
  "roles": [],
  "matched_keywords": ["Go", "PostgreSQL"],
  "missing_keywords": [" go ", "Kubernetes", "POSTGRESQL", "Terraform"],
  "ats_readability_score": 80
}`
	srv, recorded := newMockGroqServer(t, []scriptedGroqResponse{
		wrapGroqContent(phase1Overlap),
		wrapGroqContent(samplePhase2JSON()),
	})
	defer srv.Close()

	app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
	rec := httptest.NewRecorder()
	_, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	phase2Prompt := (*recorded)[1].Messages[1].Content
	const marker = "honest_advice fields only: "
	idx := strings.Index(phase2Prompt, marker)
	if idx == -1 {
		t.Fatal("could not locate missing keywords section in Phase 2 prompt")
	}
	lineEnd := strings.Index(phase2Prompt[idx:], "\n")
	missingLine := phase2Prompt[idx+len(marker) : idx+lineEnd]

	if missingLine != "Kubernetes, Terraform" {
		t.Errorf("deduplicated missing keywords = %q, want %q", missingLine, "Kubernetes, Terraform")
	}
}

func TestAnalyzeCV_ScoringAndCandidateStatus(t *testing.T) {
	tests := []struct {
		name           string
		matched        []string
		missing        []string
		alignmentLevel string
		bulletQuality  string
		riskFlags      int
		wantScore      int
		wantAlignLabel string
		wantStatus     string
	}{
		{
			name:           "perfect signals yield 100 and High Potential",
			matched:        []string{"Go", "SQL", "Docker", "AWS"},
			missing:        nil,
			alignmentLevel: "excellent",
			bulletQuality:  "strong",
			riskFlags:      0,
			wantScore:      100,
			wantAlignLabel: "strong",
			wantStatus:     "High Potential",
		},
		{
			name:           "moderate signals yield 55 and Needs Work",
			matched:        []string{"Go", "SQL"},
			missing:        []string{"Docker", "AWS"},
			alignmentLevel: "moderate",
			bulletQuality:  "good",
			riskFlags:      2,
			wantScore:      55,
			wantAlignLabel: "moderate",
			wantStatus:     "Needs Work",
		},
		{
			name:           "weak alignment and excessive risk flags clamp penalty at 0 and yield Misaligned",
			matched:        nil,
			missing:        []string{"Go", "SQL", "Docker", "AWS"},
			alignmentLevel: "weak",
			bulletQuality:  "poor",
			riskFlags:      8,
			wantScore:      6,
			wantAlignLabel: "weak",
			wantStatus:     "Misaligned",
		},
		{
			name:           "zero total keywords defaults kwRatio to 0.5 and score 74 stays Needs Work",
			matched:        nil,
			missing:        nil,
			alignmentLevel: "strong",
			bulletQuality:  "strong",
			riskFlags:      0,
			wantScore:      74,
			wantAlignLabel: "strong",
			wantStatus:     "Needs Work",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("GROQ_API_KEY", "test-key")

			p1Bytes, _ := json.Marshal(Phase1Result{
				IsCV:                true,
				MatchedKeywords:     tc.matched,
				MissingKeywords:     tc.missing,
				ATSReadabilityScore: 80,
			})
			p2Bytes, _ := json.Marshal(Phase2Result{
				AlignmentLevel:  tc.alignmentLevel,
				BulletQuality:   tc.bulletQuality,
				RiskFlagCount:   tc.riskFlags,
				Strategy:        Strategy{RecommendedAction: "proceed"},
				TailoredSummary: "Concise backend engineering summary highlighting verified technical impact.",
				HonestAdvice:    "Detailed straight talk advice containing more than fifteen words so the fallback advice generator does not replace this text.",
			})

			srv, _ := newMockGroqServer(t, []scriptedGroqResponse{
				wrapGroqContent(string(p1Bytes)),
				wrapGroqContent(string(p2Bytes)),
			})
			defer srv.Close()

			app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
			rec := httptest.NewRecorder()
			res, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if res.MatchScore != tc.wantScore {
				t.Errorf("MatchScore = %d, want %d", res.MatchScore, tc.wantScore)
			}
			if res.Strategy.Alignment != tc.wantAlignLabel {
				t.Errorf("Strategy.Alignment = %q, want %q", res.Strategy.Alignment, tc.wantAlignLabel)
			}
			if res.CandidateStatus != tc.wantStatus {
				t.Errorf("CandidateStatus = %q, want %q", res.CandidateStatus, tc.wantStatus)
			}
		})
	}
}

func TestAnalyzeCV_OutputVerificationGuardrails(t *testing.T) {
	t.Run("truncates >60-word summary at sentence boundary, reassigns unmatched bullets, generates honest_advice fallback, and overrides weak+proceed to pivot_role", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		longSummary := "Seasoned operations specialist delivering measurable value across Nigerian enterprises. " +
			strings.Repeat("word ", 55) + "final."

		p2Bytes, _ := json.Marshal(Phase2Result{
			AlignmentLevel:  "weak",
			BulletQuality:   "fair",
			RiskFlagCount:   1,
			Strategy:        Strategy{RecommendedAction: "proceed"},
			TailoredSummary: longSummary,
			HonestAdvice:    "Too short.", // < 15 words -> triggers fallback
			ImprovedBulletPoints: []ImprovedBullet{
				{Role: "Backend Engineer @ Paystack", Bullet: "Exact role match."},
				{Role: "Hallucinated Director @ Unknown Corp", Bullet: "Unmatched role bullet."},
			},
		})

		srv, _ := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(string(p2Bytes)),
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		res, err := app.analyzeCV(context.Background(), "cv", "jd", "tech", rec, rec)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}

		// Summary truncated at first sentence boundary within 50-word cap.
		if len(strings.Fields(res.TailoredSummary)) > 50 {
			t.Errorf("expected truncated summary <= 50 words, got %d words: %q", len(strings.Fields(res.TailoredSummary)), res.TailoredSummary)
		}
		if !strings.HasSuffix(res.TailoredSummary, ".") {
			t.Errorf("expected summary truncated cleanly at sentence punctuation, got: %q", res.TailoredSummary)
		}

		// Bullet role matching & General Experience fallback.
		if len(res.ImprovedBulletPoints) != 2 {
			t.Fatalf("expected 2 bullets, got %d", len(res.ImprovedBulletPoints))
		}
		if res.ImprovedBulletPoints[0].RoleIndex != 0 {
			t.Errorf("bullet 0 RoleIndex = %d, want 0", res.ImprovedBulletPoints[0].RoleIndex)
		}
		if res.ImprovedBulletPoints[1].Role != "General Experience" || res.ImprovedBulletPoints[1].RoleIndex != -1 {
			t.Errorf("unmatched bullet = %+v, want Role='General Experience', RoleIndex=-1", res.ImprovedBulletPoints[1])
		}

		// Honest advice fallback triggered and references alignment + missing keyword.
		if !strings.Contains(res.HonestAdvice, "weak alignment") || !strings.Contains(res.HonestAdvice, "Kubernetes") {
			t.Errorf("expected generated fallback honest_advice, got: %q", res.HonestAdvice)
		}

		// Consistency override: weak + proceed -> pivot_role.
		if res.Strategy.RecommendedAction != "pivot_role" {
			t.Errorf("RecommendedAction = %q, want pivot_role", res.Strategy.RecommendedAction)
		}
	})

	t.Run("overrides alignment=none with upskill to pivot_role", func(t *testing.T) {
		t.Setenv("GROQ_API_KEY", "test-key")

		p2Bytes, _ := json.Marshal(Phase2Result{
			AlignmentLevel:  "none",
			BulletQuality:   "poor",
			RiskFlagCount:   2,
			Strategy:        Strategy{RecommendedAction: "upskill"},
			TailoredSummary: "", // Also exercises empty summary -> generateFallbackSummary
			HonestAdvice:    "Your background does not align with this role right now and requires a strategic pivot toward adjacent opportunities.",
		})

		srv, _ := newMockGroqServer(t, []scriptedGroqResponse{
			wrapGroqContent(samplePhase1JSON()),
			wrapGroqContent(string(p2Bytes)),
		})
		defer srv.Close()

		app := &App{groqEndpoint: srv.URL, groqHTTPClient: srv.Client(), groqRetryDelay: time.Millisecond}
		rec := httptest.NewRecorder()
		res, err := app.analyzeCV(context.Background(), "cv", "jd", "Finance Analyst", rec, rec)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if res.Strategy.RecommendedAction != "pivot_role" {
			t.Errorf("RecommendedAction = %q, want pivot_role", res.Strategy.RecommendedAction)
		}
		if res.CandidateStatus != "Misaligned" {
			t.Errorf("CandidateStatus = %q, want Misaligned", res.CandidateStatus)
		}
		if !strings.Contains(res.TailoredSummary, "Finance Analyst") {
			t.Errorf("expected fallback summary for empty tailored_summary, got: %q", res.TailoredSummary)
		}
	})
}
