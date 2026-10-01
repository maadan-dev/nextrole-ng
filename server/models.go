package main

import (
	"time"
)

type ImprovedBullet struct {
	Role      string `json:"role"`
	Bullet    string `json:"bullet"`
	RoleIndex int    `json:"role_index"` // Maps to cv_facts.roles[index], -1 for General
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

type RoleOmission struct {
	Role   string `json:"role"`
	Reason string `json:"reason"`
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
	TargetPositioning     string         `json:"target_positioning"`
	NarrativeAngle        string         `json:"narrative_angle"`
	SeniorityLevel        string         `json:"seniority_level"`
	MarketTier            string         `json:"market_tier"`
	KeyStrengths          []string       `json:"key_strengths"`
	WeakAreas             []string       `json:"weak_areas"`
	RiskFlags             []RiskFlag     `json:"risk_flags"`
	RepositioningStrategy string         `json:"repositioning_strategy"`
	BulletFocus           string         `json:"bullet_focus"`
	ATSStrategy           string         `json:"ats_strategy"`
	ConfidenceScore       int            `json:"confidence_score"`
	Alignment             string         `json:"alignment"`
	RecommendedAction     string         `json:"recommended_action"`
	RoleOmissions         []RoleOmission `json:"role_omissions"`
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
	AlignmentLevel       string           `json:"alignment_level"`
	RiskFlagCount        int              `json:"risk_flag_count"`
	BulletQuality        string           `json:"bullet_quality"`
	ImprovedBulletPoints []ImprovedBullet `json:"improved_bullet_points"`
	TailoredSummary      string           `json:"tailored_summary"`
	HonestAdvice         string           `json:"honest_advice"`
}

type UsageRecord struct {
	UserID             string `json:"user_id"`
	UsageCount         int    `json:"usage_count"`
	UsageLimit         int    `json:"usage_limit"`
	Feedback           string `json:"feedback,omitempty"`
	UnlockedByFeedback bool   `json:"unlocked_by_feedback"`
	Name               string `json:"name,omitempty"`
	LastRole           string `json:"last_role,omitempty"`
	LastScore          *int   `json:"last_score,omitempty"`
	LastAlignment      string `json:"last_alignment,omitempty"`
}

type UsageRequest struct {
	UserID       string `json:"user_id"`
	Action       string `json:"action"` // "increment" or "feedback"
	FeedbackText string `json:"feedback_text"`
}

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

type GroqMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type GroqResponseFormat struct {
	Type string `json:"type"`
}

type GroqChatRequest struct {
	Model          string              `json:"model"`
	Messages       []GroqMessage       `json:"messages"`
	ResponseFormat *GroqResponseFormat `json:"response_format,omitempty"`
	Temperature    float64             `json:"temperature"`
	MaxTokens      int                 `json:"max_tokens,omitempty"`
}

type GroqChatChoice struct {
	Message GroqMessage `json:"message"`
}

type GroqChatResponse struct {
	ID      string           `json:"id"`
	Choices []GroqChatChoice `json:"choices"`
	Error   *struct {
		Message string `json:"message"`
		Type    string `json:"type"`
		Code    string `json:"code"`
	} `json:"error,omitempty"`
}

type loginAttempt struct {
	count       int
	windowStart time.Time
}

type saveRateEntry struct {
	count       int
	windowStart time.Time
}
