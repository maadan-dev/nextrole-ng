package main

import (
	"archive/zip"
	"bytes"
	"fmt"
	"io"
	"regexp"
	"strings"

	"github.com/dslipak/pdf"
)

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
