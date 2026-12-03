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
	"time"
)

const DefaultGroqModel = "openai/gpt-oss-120b"
const DefaultGroqEndpoint = "https://api.groq.com/openai/v1/chat/completions"
const PipelineVersion = "v3.0-groq"

const SystemInstruction = `You are a Senior Nigerian HR Consultant and Executive Career Coach.`

func (a *App) callGroq(ctx context.Context, systemPrompt, userPrompt string, isJSON bool) (string, error) {
	apiKey := os.Getenv("GROQ_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("GROQ_API_KEY is not configured")
	}

	model := os.Getenv("GROQ_MODEL")
	if model == "" {
		model = DefaultGroqModel
	}

	messages := []GroqMessage{
		{Role: "system", Content: systemPrompt},
		{Role: "user", Content: userPrompt},
	}

	reqBody := GroqChatRequest{
		Model:       model,
		Messages:    messages,
		Temperature: 0.0,
		MaxTokens:   8192,
	}
	if isJSON {
		reqBody.ResponseFormat = &GroqResponseFormat{Type: "json_object"}
	}

	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("failed to marshal groq request: %w", err)
	}

	endpoint := a.groqEndpoint
	if endpoint == "" {
		endpoint = DefaultGroqEndpoint
	}

	httpReq, err := http.NewRequestWithContext(ctx, "POST", endpoint, bytes.NewBuffer(jsonBytes))
	if err != nil {
		return "", fmt.Errorf("failed to create groq request: %w", err)
	}

	httpReq.Header.Set("Authorization", "Bearer "+apiKey)
	httpReq.Header.Set("Content-Type", "application/json")

	client := a.groqHTTPClient
	if client == nil {
		client = &http.Client{Timeout: 90 * time.Second}
	}
	resp, err := client.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("groq http request failed: %w", err)
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("failed to read groq response body: %w", err)
	}

	if resp.StatusCode == 429 {
		log.Printf("[RATE-LIMIT] Groq quota exceeded (429) - returning service_busy")
		return "", fmt.Errorf("service_busy")
	}

	if resp.StatusCode != http.StatusOK {
		log.Printf("[GROQ-ERROR] Status: %d, Body: %s", resp.StatusCode, string(bodyBytes))
		return "", fmt.Errorf("groq API returned status %d: %s", resp.StatusCode, string(bodyBytes))
	}

	var chatResp GroqChatResponse
	if err := json.Unmarshal(bodyBytes, &chatResp); err != nil {
		return "", fmt.Errorf("failed to parse groq response json: %w", err)
	}

	if chatResp.Error != nil && chatResp.Error.Message != "" {
		return "", fmt.Errorf("groq api error: %s", chatResp.Error.Message)
	}

	if len(chatResp.Choices) == 0 {
		return "", fmt.Errorf("groq returned no choices")
	}

	return chatResp.Choices[0].Message.Content, nil
}

func (a *App) callGroqWithRetry(ctx context.Context, systemPrompt, userPrompt string, isJSON bool) (string, error) {
	if err := ctx.Err(); err != nil {
		return "", err
	}

	retryDelay := a.groqRetryDelay
	if retryDelay <= 0 {
		retryDelay = 1 * time.Second
	}

	const maxAttempts = 2
	var lastErr error
	for attempt := 1; attempt <= maxAttempts; attempt++ {
		respStr, err := a.callGroq(ctx, systemPrompt, userPrompt, isJSON)
		if err == nil {
			return respStr, nil
		}
		lastErr = err
		if strings.Contains(err.Error(), "service_busy") {
			return "", err
		}
		log.Printf("[GROQ-RETRY] Attempt %d failed: %v", attempt, err)
		if attempt == maxAttempts {
			break
		}
		timer := time.NewTimer(retryDelay)
		select {
		case <-ctx.Done():
			timer.Stop()
			return "", ctx.Err()
		case <-timer.C:
		}
	}
	return "", lastErr
}
