package main

import (
	"archive/zip"
	"bytes"
	"fmt"
	"strings"
	"testing"
)

// buildDocx creates an in-memory DOCX (ZIP) archive with the given file entries.
func buildDocx(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for name, content := range files {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatalf("failed to create zip entry %s: %v", name, err)
		}
		if _, err := w.Write([]byte(content)); err != nil {
			t.Fatalf("failed to write zip entry %s: %v", name, err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("failed to close zip writer: %v", err)
	}
	return buf.Bytes()
}

// buildMinimalPDF constructs a valid minimal PDF containing the given plain text lines
// and optional raw extra content (such as URI annotations) inside the PDF byte stream.
func buildMinimalPDF(textLines []string, rawExtra string) []byte {
	var streamBuf bytes.Buffer
	streamBuf.WriteString("BT\n/F1 12 Tf\n72 720 Td\n")
	for i, line := range textLines {
		escaped := strings.NewReplacer(`\`, `\\`, `(`, `\(`, `)`, `\)`).Replace(line)
		if i > 0 {
			streamBuf.WriteString("0 -14 Td\n")
		}
		streamBuf.WriteString(fmt.Sprintf("(%s) Tj\n", escaped))
	}
	streamBuf.WriteString("ET\n")
	stream := streamBuf.String()

	objects := []string{
		"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
		"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
		fmt.Sprintf("3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R %s >>\nendobj\n", rawExtra),
		"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
		fmt.Sprintf("5 0 obj\n<< /Length %d >>\nstream\n%sendstream\nendobj\n", len(stream), stream),
	}

	var pdfBuf bytes.Buffer
	pdfBuf.WriteString("%PDF-1.4\n")
	offsets := make([]int, len(objects))
	for i, obj := range objects {
		offsets[i] = pdfBuf.Len()
		pdfBuf.WriteString(obj)
	}

	xrefPos := pdfBuf.Len()
	pdfBuf.WriteString(fmt.Sprintf("xref\n0 %d\n", len(objects)+1))
	pdfBuf.WriteString("0000000000 65535 f \n")
	for _, off := range offsets {
		pdfBuf.WriteString(fmt.Sprintf("%010d 00000 n \n", off))
	}
	pdfBuf.WriteString(fmt.Sprintf("trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n", len(objects)+1, xrefPos))
	return pdfBuf.Bytes()
}

func TestExtractDocxText(t *testing.T) {
	tests := []struct {
		name           string
		input          []byte
		wantSubstrings []string
		wantAbsent     []string
		wantErr        bool
	}{
		{
			name: "extracts plain paragraphs and collapses whitespace",
			input: buildDocx(t, map[string]string{
				"word/document.xml": `<?xml version="1.0" encoding="UTF-8"?>
					<w:document><w:body>
						<w:p><w:r><w:t>Adaeze Okafor</w:t></w:r></w:p>
						<w:p><w:r><w:t>Software   Engineer   at   Paystack</w:t></w:r></w:p>
					</w:body></w:document>`,
			}),
			wantSubstrings: []string{"Adaeze Okafor", "Software Engineer at Paystack"},
			wantAbsent:     []string{"<w:p>", "<w:t>", "[Metadata Links:"},
		},
		{
			name: "decodes standard XML entities",
			input: buildDocx(t, map[string]string{
				"word/document.xml": `<w:document><w:body><w:p><w:r><w:t>R&amp;D &lt;Lead&gt; &quot;FinTech&quot; O&apos;Brien</w:t></w:r></w:p></w:body></w:document>`,
			}),
			wantSubstrings: []string{`R&D <Lead> "FinTech" O'Brien`},
			wantAbsent:     []string{"&amp;", "&lt;", "&gt;", "&quot;", "&apos;"},
		},
		{
			name: "recovers hidden LinkedIn and GitHub hyperlinks from XML attributes",
			input: buildDocx(t, map[string]string{
				"word/document.xml": `<w:document><w:body>
					<w:p><w:hyperlink r:href="https://www.linkedin.com/in/chinedu-eze"><w:r><w:t>LinkedIn</w:t></w:r></w:hyperlink></w:p>
					<w:p><w:hyperlink r:href="https://github.com/chinedu-eze"><w:r><w:t>GitHub</w:t></w:r></w:hyperlink></w:p>
				</w:body></w:document>`,
			}),
			wantSubstrings: []string{
				"LinkedIn",
				"[Metadata Links:",
				"https://www.linkedin.com/in/chinedu-eze",
				"https://github.com/chinedu-eze",
			},
		},
		{
			name: "recovers standard external LinkedIn and GitHub hyperlinks via word/_rels/document.xml.rels",
			input: buildDocx(t, map[string]string{
				"word/document.xml": `<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>
					<w:p><w:r><w:t>Adaeze Okafor</w:t></w:r></w:p>
					<w:p><w:hyperlink r:id="rId4"><w:r><w:t>LinkedIn Profile</w:t></w:r></w:hyperlink></w:p>
					<w:p><w:hyperlink r:id="rId5"><w:r><w:t>GitHub Portfolio</w:t></w:r></w:hyperlink></w:p>
					<w:p><w:hyperlink r:id="rId6"><w:r><w:t>Personal Blog</w:t></w:r></w:hyperlink></w:p>
				</w:body></w:document>`,
				"word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
					<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
						<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
						<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://www.linkedin.com/in/adaeze-okafor" TargetMode="External"/>
						<Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://github.com/adaeze-okafor" TargetMode="External"/>
						<Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://adaeze.blog" TargetMode="External"/>
						<Relationship Id="rId99" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://linkedin.com/in/unreferenced-user" TargetMode="External"/>
					</Relationships>`,
			}),
			wantSubstrings: []string{
				"Adaeze Okafor",
				"LinkedIn Profile",
				"[Metadata Links:",
				"https://www.linkedin.com/in/adaeze-okafor",
				"https://github.com/adaeze-okafor",
			},
			wantAbsent: []string{
				"styles.xml",
				"https://adaeze.blog",
				"unreferenced-user",
			},
		},
		{
			name: "handles malformed word/_rels/document.xml.rels without breaking normal text extraction",
			input: buildDocx(t, map[string]string{
				"word/document.xml":            `<w:document><w:body><w:p><w:r><w:t>Chidi Okafor Backend Engineer</w:t></w:r></w:p></w:body></w:document>`,
				"word/_rels/document.xml.rels": `<Relationships><Relationship Id="rId1" broken-xml`,
			}),
			wantSubstrings: []string{"Chidi Okafor Backend Engineer"},
			wantAbsent:     []string{"[Metadata Links:"},
		},
		{
			name:    "returns error when word/document.xml is missing",
			input:   buildDocx(t, map[string]string{"[Content_Types].xml": "<Types/>"}),
			wantErr: true,
		},
		{
			name:    "returns error when word/document.xml is empty",
			input:   buildDocx(t, map[string]string{"word/document.xml": ""}),
			wantErr: true,
		},
		{
			name:    "returns error on corrupted non-zip bytes",
			input:   []byte("this is not a valid docx zip archive"),
			wantErr: true,
		},
		{
			name:    "returns error on empty input",
			input:   []byte{},
			wantErr: true,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := extractDocxText(tc.input)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("expected error, got nil (output: %q)", got)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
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

func TestExtractTextFallback(t *testing.T) {
	longCVLines := []string{
		"Tunde Adebayo - Senior Backend Engineer - Lagos, Nigeria",
		"Experience: Led payment API reliability initiatives at Flutterwave, reducing p99 latency by 42 percent across high-volume settlement pipelines.",
		"Built automated reconciliation services in Go and PostgreSQL processing over 150,000 daily Naira transactions with 99.98 percent uptime.",
		"Education: B.Sc. Computer Science, University of Lagos (Second Class Upper). Completed NYSC in Lagos State.",
	}

	tests := []struct {
		name           string
		input          []byte
		wantSubstrings []string
		wantAbsent     []string
		wantErr        bool
	}{
		{
			name:           "extracts text from valid PDF with sufficient length",
			input:          buildMinimalPDF(longCVLines, ""),
			wantSubstrings: []string{"Tunde Adebayo", "Flutterwave", "University of Lagos"},
			wantAbsent:     []string{"[Metadata Links:"},
		},
		{
			name: "recovers hidden LinkedIn and GitHub URLs from raw PDF metadata",
			input: buildMinimalPDF(
				longCVLines,
				`/Annots [<< /Type /Annot /Subtype /Link /A << /S /URI /URI (https://www.linkedin.com/in/tunde-adebayo) >> >> << /Type /Annot /Subtype /Link /A << /S /URI /URI (https://github.com/tunde-adebayo) >> >>]`,
			),
			wantSubstrings: []string{
				"Tunde Adebayo",
				"[Metadata Links:",
				"https://www.linkedin.com/in/tunde-adebayo",
				"https://github.com/tunde-adebayo",
			},
		},
		{
			name:    "rejects PDF with fewer than 200 extracted characters",
			input:   buildMinimalPDF([]string{"Short CV", "Too brief"}, ""),
			wantErr: true,
		},
		{
			name: "rejects PDF with short extracted text even when long metadata URLs exceed 200 total chars",
			input: buildMinimalPDF(
				[]string{"Scanned CV", "Name Only"},
				`/Annots [`+
					`<< /Type /Annot /Subtype /Link /A << /S /URI /URI (https://www.linkedin.com/in/very-long-profile-slug-one-1234567890) >> >> `+
					`<< /Type /Annot /Subtype /Link /A << /S /URI /URI (https://www.linkedin.com/in/very-long-profile-slug-two-1234567890) >> >> `+
					`<< /Type /Annot /Subtype /Link /A << /S /URI /URI (https://github.com/very-long-organization-name/very-long-repository-name) >> >>`+
					`]`,
			),
			wantErr: true,
		},
		{
			name:    "returns error on corrupted PDF bytes",
			input:   []byte("%PDF-1.4 corrupted garbage without xref"),
			wantErr: true,
		},
		{
			name:    "returns error on empty byte slice",
			input:   []byte{},
			wantErr: true,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := extractTextFallback(tc.input)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("expected error, got nil (output: %q)", got)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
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
