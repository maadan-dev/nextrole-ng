package main

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"fmt"
	"io"
	"regexp"
	"strings"

	"github.com/dslipak/pdf"
)

var profileURLRegex = regexp.MustCompile(`(?:https?://)?(?:www\.)?(?:linkedin\.com|github\.com)/[^\s"()<>]+`)
var docxRelIDRegex = regexp.MustCompile(`r:id=["']([^"']+)["']`)

type docxRelationships struct {
	Relationships []struct {
		ID         string `xml:"Id,attr"`
		Type       string `xml:"Type,attr"`
		Target     string `xml:"Target,attr"`
		TargetMode string `xml:"TargetMode,attr"`
	} `xml:"Relationship"`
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
	if len(text) < 200 {
		return "", fmt.Errorf("insufficient text extracted")
	}

	// Technical Fix: Scan raw PDF buffer for hidden LinkedIn/GitHub URLs
	links := profileURLRegex.FindAllString(string(buf), -1)
	if len(links) > 0 {
		text += "\n[Metadata Links: " + strings.Join(links, " ") + "]"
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
	var relsContent []byte
	for _, f := range reader.File {
		switch f.Name {
		case "word/document.xml":
			rc, err := f.Open()
			if err != nil {
				return "", err
			}
			content, _ := io.ReadAll(rc)
			rc.Close()
			docContent = string(content)
		case "word/_rels/document.xml.rels":
			rc, err := f.Open()
			if err == nil {
				relsContent, _ = io.ReadAll(rc)
				rc.Close()
			}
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

	// Recover LinkedIn/GitHub URLs from both inline document.xml and referenced word/_rels/document.xml.rels hyperlinks.
	seen := make(map[string]bool)
	var links []string
	addLink := func(link string) {
		if link != "" && !seen[link] {
			seen[link] = true
			links = append(links, link)
		}
	}

	for _, link := range profileURLRegex.FindAllString(docContent, -1) {
		addLink(link)
	}

	if len(relsContent) > 0 {
		var rels docxRelationships
		if xml.Unmarshal(relsContent, &rels) == nil {
			referencedIDs := make(map[string]bool)
			for _, m := range docxRelIDRegex.FindAllStringSubmatch(docContent, -1) {
				if len(m) > 1 {
					referencedIDs[m[1]] = true
				}
			}
			for _, rel := range rels.Relationships {
				if !referencedIDs[rel.ID] {
					continue
				}
				if !strings.HasSuffix(strings.ToLower(rel.Type), "/hyperlink") {
					continue
				}
				if rel.TargetMode != "" && !strings.EqualFold(rel.TargetMode, "External") {
					continue
				}
				for _, link := range profileURLRegex.FindAllString(rel.Target, -1) {
					addLink(link)
				}
			}
		}
	}

	if len(links) > 0 {
		text += "\n[Metadata Links: " + strings.Join(links, " ") + "]"
	}

	return text, nil
}
