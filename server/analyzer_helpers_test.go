package main

import (
	"reflect"
	"strings"
	"testing"
)

func TestNormalizeNumbers(t *testing.T) {
	tests := []struct {
		name  string
		input []interface{}
		want  []string
	}{
		{
			name:  "converts mixed numeric and string types to strings",
			input: []interface{}{42, 3.14, "150%", int64(100000)},
			want:  []string{"42", "3.14", "150%", "100000"},
		},
		{
			name:  "handles empty slice",
			input: []interface{}{},
			want:  nil,
		},
		{
			name:  "handles nil slice",
			input: nil,
			want:  nil,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := normalizeNumbers(tc.input)
			if !reflect.DeepEqual(got, tc.want) {
				t.Errorf("normalizeNumbers(%v) = %#v, want %#v", tc.input, got, tc.want)
			}
		})
	}
}

func TestFormatEducation(t *testing.T) {
	tests := []struct {
		name           string
		input          []Education
		wantExact      string
		wantSubstrings []string
		wantAbsent     []string
	}{
		{
			name:      "empty education returns None provided",
			input:     nil,
			wantExact: "None provided",
		},
		{
			name: "formats complete education record with grade, dates, and coursework",
			input: []Education{
				{
					Degree:      "B.Sc. Economics",
					Institution: "University of Ibadan",
					Grade:       "Second Class Upper",
					StartDate:   "2018",
					EndDate:     "2022",
					Coursework:  []string{"Econometrics", "Corporate Finance"},
				},
			},
			wantSubstrings: []string{
				"Education 1: B.Sc. Economics at University of Ibadan",
				"(Grade: Second Class Upper)",
				"[2018 - 2022]",
				"Relevant Coursework: Econometrics, Corporate Finance",
			},
		},
		{
			name: "omits empty optional fields and formats single-sided dates cleanly",
			input: []Education{
				{
					Degree:      "HND Accountancy",
					Institution: "Yaba College of Technology",
				},
				{
					Degree:      "MBA",
					Institution: "Lagos Business School",
					EndDate:     "2025",
				},
				{
					Degree:      "M.Sc. Data Science",
					Institution: "University of Lagos",
					StartDate:   "2024",
				},
			},
			wantSubstrings: []string{
				"Education 1: HND Accountancy at Yaba College of Technology\n",
				"Education 2: MBA at Lagos Business School [2025]\n",
				"Education 3: M.Sc. Data Science at University of Lagos [2024]\n",
			},
			wantAbsent: []string{"Grade:", "Relevant Coursework:", "[ - ", " - ]"},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := formatEducation(tc.input)
			if tc.wantExact != "" {
				if got != tc.wantExact {
					t.Errorf("formatEducation() = %q, want %q", got, tc.wantExact)
				}
				return
			}
			for _, sub := range tc.wantSubstrings {
				if !strings.Contains(got, sub) {
					t.Errorf("expected output to contain %q, got %q", sub, got)
				}
			}
			for _, abs := range tc.wantAbsent {
				if strings.Contains(got, abs) {
					t.Errorf("expected output NOT to contain %q, got %q", abs, got)
				}
			}
		})
	}
}

func TestFormatProjects(t *testing.T) {
	tests := []struct {
		name           string
		input          []Project
		wantExact      string
		wantSubstrings []string
		wantAbsent     []string
	}{
		{
			name:      "empty projects returns None provided",
			input:     []Project{},
			wantExact: "None provided",
		},
		{
			name: "formats complete project with description, tech stack, and link",
			input: []Project{
				{
					Name:        "NairaFlow Analytics",
					Description: "Real-time POS reconciliation dashboard",
					TechStack:   []string{"Go", "PostgreSQL", "React"},
					Link:        "https://github.com/example/nairaflow",
				},
			},
			wantSubstrings: []string{
				"Project 1: NairaFlow Analytics",
				"— Real-time POS reconciliation dashboard",
				"[Stack: Go, PostgreSQL, React]",
				"(https://github.com/example/nairaflow)",
			},
		},
		{
			name: "omits empty optional project fields and numbers multiple entries",
			input: []Project{
				{Name: "Retail Forecasting Model"},
				{Name: "Invoice Parser", TechStack: []string{"Python"}},
			},
			wantSubstrings: []string{
				"Project 1: Retail Forecasting Model",
				"Project 2: Invoice Parser [Stack: Python]",
			},
			wantAbsent: []string{"—", "http"},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := formatProjects(tc.input)
			if tc.wantExact != "" {
				if got != tc.wantExact {
					t.Errorf("formatProjects() = %q, want %q", got, tc.wantExact)
				}
				return
			}
			for _, sub := range tc.wantSubstrings {
				if !strings.Contains(got, sub) {
					t.Errorf("expected output to contain %q, got %q", sub, got)
				}
			}
			for _, abs := range tc.wantAbsent {
				if strings.Contains(got, abs) {
					t.Errorf("expected output NOT to contain %q, got %q", abs, got)
				}
			}
		})
	}
}

func TestGenerateFallbackSummary(t *testing.T) {
	tests := []struct {
		name           string
		facts          CVFacts
		targetRole     string
		wantSubstrings []string
		wantAbsent     []string
	}{
		{
			name: "uses target role, strips B.Sc. prefix, caps tools at 3, and includes top achievement",
			facts: CVFacts{
				Education:    []Education{{Degree: "B.Sc. Computer Science"}},
				Tools:        []string{"Go", "PostgreSQL", "Docker", "Kubernetes"},
				Achievements: []string{"Reduced checkout latency by 35%"},
				Roles:        []CVRole{{Title: "Backend Developer", Company: "Paystack"}},
			},
			targetRole: "Software Engineer",
			wantSubstrings: []string{
				"Goal-driven Computer Science graduate and aspiring Software Engineer",
				"skilled in Go, PostgreSQL, Docker",
				"reduced checkout latency by 35%",
				"drive measurable impact as a Software Engineer.",
			},
			wantAbsent: []string{"B.Sc.", "Kubernetes", "Paystack"},
		},
		{
			name: "falls back to first role title and company and uses 'an' for vowel-initial role",
			facts: CVFacts{
				Education: []Education{{Degree: "HND Accountancy"}},
				Roles:     []CVRole{{Title: "Audit Associate", Company: "KPMG Nigeria"}},
			},
			targetRole: "",
			wantSubstrings: []string{
				"Goal-driven HND Accountancy graduate and aspiring Audit Associate",
				"delivering value at KPMG Nigeria",
				"as an Audit Associate.",
			},
			wantAbsent: []string{"as a Audit Associate"},
		},
		{
			name:       "falls back to generic Professional identity when facts and targetRole are empty",
			facts:      CVFacts{},
			targetRole: "",
			wantSubstrings: []string{
				"Dedicated and results-driven Professional.",
				"drive measurable impact as a Professional.",
			},
		},
		{
			name: "strips BSc prefix without period",
			facts: CVFacts{
				Education: []Education{{Degree: "BSc Finance"}},
			},
			targetRole: "Financial Analyst",
			wantSubstrings: []string{
				"Goal-driven Finance graduate and aspiring Financial Analyst",
				"as a Financial Analyst.",
			},
			wantAbsent: []string{"BSc"},
		},
		{
			name: "strips uppercase B.SC. prefix case-insensitively",
			facts: CVFacts{
				Education: []Education{{Degree: "B.SC. Physics"}},
			},
			targetRole: "Operations Manager",
			wantSubstrings: []string{
				"Goal-driven Physics graduate and aspiring Operations Manager",
				"as an Operations Manager.",
			},
			wantAbsent: []string{"B.SC."},
		},
		{
			name: "strips B.Sc prefix without trailing period",
			facts: CVFacts{
				Education: []Education{{Degree: "B.Sc Physics"}},
			},
			targetRole: "Engineer",
			wantSubstrings: []string{
				"Goal-driven Physics graduate and aspiring Engineer",
				"as an Engineer.",
			},
			wantAbsent: []string{"B.Sc"},
		},
		{
			name: "strips lowercase bsc prefix and preserves remaining subject",
			facts: CVFacts{
				Education: []Education{{Degree: "bsc economics"}},
			},
			targetRole: "Business Analyst",
			wantSubstrings: []string{
				"Goal-driven economics graduate and aspiring Business Analyst",
				"as a Business Analyst.",
			},
			wantAbsent: []string{"bsc"},
		},
		{
			name: "does not strip bsc when appearing in the middle of a degree name",
			facts: CVFacts{
				Education: []Education{{Degree: "Postgraduate Diploma in BSc Education"}},
			},
			targetRole: "Instructor",
			wantSubstrings: []string{
				"Goal-driven Postgraduate Diploma in BSc Education graduate and aspiring Instructor",
				"as an Instructor.",
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := generateFallbackSummary(tc.facts, tc.targetRole, Strategy{})
			if strings.TrimSpace(got) == "" {
				t.Fatal("expected non-empty fallback summary")
			}
			for _, sub := range tc.wantSubstrings {
				if !strings.Contains(got, sub) {
					t.Errorf("expected summary to contain %q, got %q", sub, got)
				}
			}
			for _, abs := range tc.wantAbsent {
				if strings.Contains(got, abs) {
					t.Errorf("expected summary NOT to contain %q, got %q", abs, got)
				}
			}
		})
	}
}
