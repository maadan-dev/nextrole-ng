package main

import (
	"bytes"
	"encoding/hex"
	"encoding/json"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func assertValidJPEG(t *testing.T, rec *httptest.ResponseRecorder, wantW, wantH int) {
	t.Helper()
	if ct := rec.Header().Get("Content-Type"); ct != "image/jpeg" {
		t.Errorf("Content-Type = %q, want image/jpeg", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "public, max-age=86400" {
		t.Errorf("Cache-Control = %q, want public, max-age=86400", cc)
	}
	img, err := jpeg.Decode(bytes.NewReader(rec.Body.Bytes()))
	if err != nil {
		t.Fatalf("response body is not a valid JPEG: %v", err)
	}
	bounds := img.Bounds()
	if bounds.Dx() != wantW || bounds.Dy() != wantH {
		t.Errorf("image dimensions = %dx%d, want %dx%d", bounds.Dx(), bounds.Dy(), wantW, wantH)
	}
}

func TestShareHandler(t *testing.T) {
	app := &App{}

	t.Run("rejects unsupported methods, bad POST JSON, and missing GET id", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "*")

		recDel := httptest.NewRecorder()
		app.shareHandler(recDel, httptest.NewRequest(http.MethodDelete, "/share", nil))
		if recDel.Code != http.StatusMethodNotAllowed {
			t.Errorf("DELETE status = %d, want 405", recDel.Code)
		}

		recOpt := httptest.NewRecorder()
		app.shareHandler(recOpt, httptest.NewRequest(http.MethodOptions, "/share", nil))
		if recOpt.Code != http.StatusNoContent {
			t.Errorf("OPTIONS status = %d, want 204", recOpt.Code)
		}

		recBadJSON := httptest.NewRecorder()
		app.shareHandler(recBadJSON, httptest.NewRequest(http.MethodPost, "/share", strings.NewReader("{bad")))
		if recBadJSON.Code != http.StatusBadRequest {
			t.Errorf("bad JSON status = %d, want 400", recBadJSON.Code)
		}

		recNoID := httptest.NewRecorder()
		app.shareHandler(recNoID, httptest.NewRequest(http.MethodGet, "/share", nil))
		if recNoID.Code != http.StatusBadRequest {
			t.Errorf("missing id status = %d, want 400", recNoID.Code)
		}
	})

	t.Run("POST creates 8-char hex share record and returns id and url", func(t *testing.T) {
		var inserted map[string]interface{}
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodPost || r.URL.Path != "/rest/v1/share_records" {
				t.Errorf("unexpected Supabase request: %s %s", r.Method, r.URL.Path)
			}
			_ = json.NewDecoder(r.Body).Decode(&inserted)
			w.WriteHeader(http.StatusCreated)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		payload := `{"score":88,"role":"tech","status":"High Potential","alignment":"strong","ats_score":91,"keywords_matched":9}`
		rec := httptest.NewRecorder()
		app.shareHandler(rec, httptest.NewRequest(http.MethodPost, "/share", strings.NewReader(payload)))

		if rec.Code != http.StatusOK {
			t.Fatalf("POST status = %d, want 200 (body: %s)", rec.Code, rec.Body.String())
		}
		var resp map[string]string
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("failed to decode response: %v", err)
		}
		if len(resp["id"]) != 8 {
			t.Errorf("id length = %d, want 8 (%q)", len(resp["id"]), resp["id"])
		}
		if _, err := hex.DecodeString(resp["id"]); err != nil {
			t.Errorf("id %q is not valid hex: %v", resp["id"], err)
		}
		if resp["url"] != "/share/"+resp["id"] {
			t.Errorf("url = %q, want %q", resp["url"], "/share/"+resp["id"])
		}
		if inserted["id"] != resp["id"] || inserted["score"] != float64(88) {
			t.Errorf("unexpected Supabase record: %+v", inserted)
		}
	})

	t.Run("POST returns 500 when Supabase insert fails", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusInternalServerError)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		rec := httptest.NewRecorder()
		app.shareHandler(rec, httptest.NewRequest(http.MethodPost, "/share", strings.NewReader(`{"score":75,"role":"tech"}`)))
		if rec.Code != http.StatusInternalServerError {
			t.Errorf("status = %d, want 500", rec.Code)
		}
	})

	t.Run("GET handles found record, not found, malformed JSON, and unreachable Supabase", func(t *testing.T) {
		tests := []struct {
			name        string
			body        string
			closeServer bool
			wantStatus  int
			wantScore   int
		}{
			{
				name:       "returns stored ShareRecord",
				body:       `[{"id":"abcd1234","score":82,"role":"tech","status":"High Potential","alignment":"strong","ats_score":90,"keywords_matched":7}]`,
				wantStatus: http.StatusOK,
				wantScore:  82,
			},
			{
				name:       "returns 404 when record does not exist",
				body:       `[]`,
				wantStatus: http.StatusNotFound,
			},
			{
				name:       "returns 500 on malformed JSON from Supabase",
				body:       `{corrupt`,
				wantStatus: http.StatusInternalServerError,
			},
			{
				name:        "returns 500 when Supabase is unreachable",
				closeServer: true,
				wantStatus:  http.StatusInternalServerError,
			},
		}

		for _, tc := range tests {
			t.Run(tc.name, func(t *testing.T) {
				srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					w.Header().Set("Content-Type", "application/json")
					_, _ = w.Write([]byte(tc.body))
				}))
				sbURL := srv.URL
				if tc.closeServer {
					srv.Close()
				} else {
					defer srv.Close()
				}

				t.Setenv("SUPABASE_URL", sbURL)
				t.Setenv("SUPABASE_KEY", "test-key")

				rec := httptest.NewRecorder()
				app.shareHandler(rec, httptest.NewRequest(http.MethodGet, "/share?id=abcd1234", nil))
				if rec.Code != tc.wantStatus {
					t.Fatalf("status = %d, want %d (body: %s)", rec.Code, tc.wantStatus, rec.Body.String())
				}
				if tc.wantStatus == http.StatusOK {
					var got ShareRecord
					if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
						t.Fatalf("decode ShareRecord failed: %v", err)
					}
					if got.ID != "abcd1234" || got.Score != tc.wantScore {
						t.Errorf("got = %+v, want ID=abcd1234 Score=%d", got, tc.wantScore)
					}
				}
			})
		}
	})
}

func TestShareImageHandler(t *testing.T) {
	app := &App{}

	t.Run("missing id renders generic 1200x630 JPEG and sets Content-Disposition on download=true", func(t *testing.T) {
		t.Setenv("ALLOWED_ORIGIN", "*")

		rec := httptest.NewRecorder()
		app.shareImageHandler(rec, httptest.NewRequest(http.MethodGet, "/share-image?download=true", nil))

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if cd := rec.Header().Get("Content-Disposition"); !strings.Contains(cd, "NextRole_NG_Score.png") {
			t.Errorf("Content-Disposition = %q, want attachment filename", cd)
		}
		assertValidJPEG(t, rec, 1200, 630)
	})

	t.Run("valid share id renders score card 1200x630 JPEG", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`[{"id":"abcd1234","score":91,"role":"Backend Engineer","status":"High Potential","alignment":"strong","ats_score":94,"keywords_matched":11}]`))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		rec := httptest.NewRecorder()
		app.shareImageHandler(rec, httptest.NewRequest(http.MethodGet, "/share-image?id=abcd1234", nil))

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		assertValidJPEG(t, rec, 1200, 630)
	})

	t.Run("missing record and unreachable Supabase fall back to generic 1200x630 JPEG", func(t *testing.T) {
		srvEmpty := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_, _ = w.Write([]byte(`[]`))
		}))
		defer srvEmpty.Close()

		t.Setenv("SUPABASE_URL", srvEmpty.URL)
		t.Setenv("SUPABASE_KEY", "test-key")

		recEmpty := httptest.NewRecorder()
		app.shareImageHandler(recEmpty, httptest.NewRequest(http.MethodGet, "/share-image?id=missing1", nil))
		assertValidJPEG(t, recEmpty, 1200, 630)

		srvClosed := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
		closedURL := srvClosed.URL
		srvClosed.Close()

		t.Setenv("SUPABASE_URL", closedURL)
		recErr := httptest.NewRecorder()
		app.shareImageHandler(recErr, httptest.NewRequest(http.MethodGet, "/share-image?id=offline1", nil))
		assertValidJPEG(t, recErr, 1200, 630)
	})
}

func TestShareRedirectHandler(t *testing.T) {
	app := &App{}

	t.Run("redirects to homepage when id is missing", func(t *testing.T) {
		rec := httptest.NewRecorder()
		app.shareRedirectHandler(rec, httptest.NewRequest(http.MethodGet, "/v/", nil))

		if rec.Code != http.StatusFound {
			t.Fatalf("status = %d, want 302", rec.Code)
		}
		if loc := rec.Header().Get("Location"); loc != "https://www.nextroleng.tech" {
			t.Errorf("Location = %q, want https://www.nextroleng.tech", loc)
		}
	})

	t.Run("redirects to frontend share page when record is missing or Supabase fails", func(t *testing.T) {
		srvEmpty := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_, _ = w.Write([]byte(`[]`))
		}))
		defer srvEmpty.Close()

		t.Setenv("SUPABASE_URL", srvEmpty.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("FRONTEND_URL", "https://www.nextroleng.tech")

		rec := httptest.NewRecorder()
		app.shareRedirectHandler(rec, httptest.NewRequest(http.MethodGet, "/v/deadbeef", nil))
		if rec.Code != http.StatusFound {
			t.Fatalf("status = %d, want 302", rec.Code)
		}
		if loc := rec.Header().Get("Location"); loc != "https://www.nextroleng.tech/share/deadbeef" {
			t.Errorf("Location = %q, want https://www.nextroleng.tech/share/deadbeef", loc)
		}

		srvClosed := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
		closedURL := srvClosed.URL
		srvClosed.Close()
		t.Setenv("SUPABASE_URL", closedURL)

		recErr := httptest.NewRecorder()
		app.shareRedirectHandler(recErr, httptest.NewRequest(http.MethodGet, "/v/deadbeef", nil))
		if recErr.Code != http.StatusFound || recErr.Header().Get("Location") != "https://www.nextroleng.tech/share/deadbeef" {
			t.Errorf("expected 302 fallback redirect on network error, got status=%d loc=%q", recErr.Code, recErr.Header().Get("Location"))
		}
	})

	t.Run("serves Open Graph HTML with score metadata and redirect for valid record", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`[{"id":"cafebabe","score":86,"role":"tech","status":"High Potential","alignment":"strong","ats_score":92,"keywords_matched":10}]`))
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-key")
		t.Setenv("FRONTEND_URL", "https://www.nextroleng.tech")
		t.Setenv("API_BASE_URL", "https://api.nextroleng.tech")

		rec := httptest.NewRecorder()
		app.shareRedirectHandler(rec, httptest.NewRequest(http.MethodGet, "/v/cafebabe", nil))

		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d, want 200", rec.Code)
		}
		if ct := rec.Header().Get("Content-Type"); ct != "text/html" {
			t.Errorf("Content-Type = %q, want text/html", ct)
		}
		body := rec.Body.String()
		for _, want := range []string{
			`og:title" content="I scored 86% on NextRole NG"`,
			`strong match for tech roles. ATS Score: 92% | Keywords: 10.`,
			`og:image" content="https://api.nextroleng.tech/share-image?id=cafebabe"`,
			`url=https://www.nextroleng.tech/share/cafebabe`,
		} {
			if !strings.Contains(body, want) {
				t.Errorf("HTML missing expected OG/redirect snippet %q", want)
			}
		}
	})
}

func TestRenderImages(t *testing.T) {
	app := &App{}

	scoreCardTests := []struct {
		name      string
		score     int
		status    string
		role      string
		alignment string
		atsScore  int
		keywords  int
	}{
		{
			name:      "standard high-potential score card",
			score:     85,
			status:    "High Potential",
			role:      "Backend Engineer",
			alignment: "strong",
			atsScore:  90,
			keywords:  12,
		},
		{
			name:      "empty status falls back to alignment and handles empty role",
			score:     50,
			status:    "",
			role:      "",
			alignment: "moderate",
			atsScore:  0,
			keywords:  0,
		},
		{
			name:      "long role title and unicode characters render cleanly",
			score:     77,
			status:    "Needs Work",
			role:      "Senior Enterprise Distributed Systems & FinTech Infrastructure Architect — Lagos / Abuja",
			alignment: "moderate",
			atsScore:  81,
			keywords:  6,
		},
		{
			name:      "negative and out-of-range scores still produce valid JPEG",
			score:     -25,
			status:    "Misaligned",
			role:      "Sales",
			alignment: "weak",
			atsScore:  150,
			keywords:  -3,
		},
		{
			name:      "score above 100 still produces valid JPEG",
			score:     140,
			status:    "High Potential",
			role:      "Tech",
			alignment: "strong",
			atsScore:  100,
			keywords:  20,
		},
	}

	for _, tc := range scoreCardTests {
		t.Run("renderScoreCard/"+tc.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			app.renderScoreCard(rec, tc.score, tc.status, tc.role, tc.alignment, tc.atsScore, tc.keywords)
			assertValidJPEG(t, rec, 1200, 630)
		})
	}

	t.Run("renderGenericShareImage produces valid 1200x630 JPEG", func(t *testing.T) {
		rec := httptest.NewRecorder()
		app.renderGenericShareImage(rec)
		assertValidJPEG(t, rec, 1200, 630)
	})
}

func TestCleanupOldShares(t *testing.T) {
	t.Run("skips cleanup when Supabase env vars are missing", func(t *testing.T) {
		var called atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			called.Add(1)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", "")
		t.Setenv("SUPABASE_KEY", "")
		cleanupOldShares()

		if called.Load() != 0 {
			t.Errorf("expected 0 requests when Supabase unconfigured, got %d", called.Load())
		}
	})

	t.Run("sends properly URL-encoded DELETE cutoff in +01:00 timezone", func(t *testing.T) {
		origLocal := time.Local
		t.Cleanup(func() { time.Local = origLocal })
		time.Local = time.FixedZone("WAT", 3600)

		var gotMethod, gotPath, gotCreatedAt, gotRawQuery, gotAPIKey, gotAuth string
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotMethod = r.Method
			gotPath = r.URL.Path
			gotCreatedAt = r.URL.Query().Get("created_at")
			gotRawQuery = r.URL.RawQuery
			gotAPIKey = r.Header.Get("apikey")
			gotAuth = r.Header.Get("Authorization")
			w.WriteHeader(http.StatusNoContent)
		}))
		defer srv.Close()

		t.Setenv("SUPABASE_URL", srv.URL)
		t.Setenv("SUPABASE_KEY", "test-anon-key")

		before := time.Now().AddDate(0, 0, -7).Add(-5 * time.Second)
		cleanupOldShares()
		after := time.Now().AddDate(0, 0, -7).Add(5 * time.Second)

		if gotMethod != http.MethodDelete {
			t.Errorf("method = %q, want DELETE", gotMethod)
		}
		if gotPath != "/rest/v1/share_records" {
			t.Errorf("path = %q, want /rest/v1/share_records", gotPath)
		}
		if gotAPIKey != "test-anon-key" || gotAuth != "Bearer test-anon-key" {
			t.Errorf("unexpected auth headers: apikey=%q Authorization=%q", gotAPIKey, gotAuth)
		}
		if !strings.Contains(gotRawQuery, "%2B01%3A00") {
			t.Errorf("RawQuery = %q, expected percent-encoded +01:00 offset", gotRawQuery)
		}
		if !strings.HasPrefix(gotCreatedAt, "lt.") {
			t.Fatalf("decoded created_at = %q, want prefix lt.", gotCreatedAt)
		}
		cutoffStr := strings.TrimPrefix(gotCreatedAt, "lt.")
		if !strings.HasSuffix(cutoffStr, "+01:00") {
			t.Errorf("decoded cutoff %q did not retain +01:00 offset", cutoffStr)
		}
		cutoffTime, err := time.Parse(time.RFC3339, cutoffStr)
		if err != nil {
			t.Fatalf("decoded cutoff %q is not valid RFC3339: %v", cutoffStr, err)
		}
		_, offsetSec := cutoffTime.Zone()
		if offsetSec != 3600 {
			t.Errorf("parsed timezone offset = %d seconds, want 3600 (+01:00)", offsetSec)
		}
		if cutoffTime.Before(before) || cutoffTime.After(after) {
			t.Errorf("cutoff %v outside expected 7-day window [%v, %v]", cutoffTime, before, after)
		}
	})

	t.Run("handles unreachable Supabase without panicking", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {}))
		closedURL := srv.URL
		srv.Close()

		t.Setenv("SUPABASE_URL", closedURL)
		t.Setenv("SUPABASE_KEY", "test-anon-key")
		cleanupOldShares()
	})
}
