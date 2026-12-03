package main

import (
	"context"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/joho/godotenv"
)

type App struct {
	groqEndpoint   string
	groqHTTPClient *http.Client
	groqRetryDelay time.Duration
}

func main() {
	multiWriter := io.MultiWriter(os.Stdout, appLogBuffer)
	log.SetOutput(multiWriter)
	// Initialize godotenv (loads .env if it exists)
	err := godotenv.Load()
	if err != nil {
		log.Println("No .env file found or error loading it, continuing...")
	}

	groqKey := os.Getenv("GROQ_API_KEY")
	if groqKey == "" {
		log.Println("WARNING: GROQ_API_KEY is not set in environment. /process will return an error until configured.")
	}

	model := os.Getenv("GROQ_MODEL")
	if model == "" {
		model = DefaultGroqModel
	}
	log.Printf("Groq LLM engine ready! (Version: %s, Model: %s)", PipelineVersion, model)

	app := &App{}

	// Background cleanup for old share records
	go func() {
		for {
			cleanupOldShares()
			time.Sleep(24 * time.Hour)
		}
	}()

	// SCALE-4: Periodically clean up expired admin sessions
	go func() {
		for range time.Tick(1 * time.Hour) {
			adminSessions.Range(func(key, val any) bool {
				if t, ok := val.(time.Time); ok && time.Now().After(t) {
					adminSessions.Delete(key)
				}
				return true
			})
			// Also clean up stale login attempt records
			adminLoginAttemptsMu.Lock()
			adminLoginAttempts.Range(func(key, val any) bool {
				if a, ok := val.(*loginAttempt); ok && time.Since(a.windowStart) > 2*time.Hour {
					adminLoginAttempts.Delete(key)
				}
				return true
			})
			adminLoginAttemptsMu.Unlock()
		}
	}()

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		w.Write([]byte(`{"status": "healthy", "service": "nextrole-ng"}`))
	})
	http.HandleFunc("/process", app.processHandler)
	http.HandleFunc("/usage", app.usageHandler)
	http.HandleFunc("/share", app.shareHandler)
	http.HandleFunc("/v/", app.shareRedirectHandler)
	http.HandleFunc("/share-image", app.shareImageHandler)
	http.HandleFunc("/waitlist", app.waitlistHandler)
	http.HandleFunc("/save-results", app.saveResultsHandler)
	http.HandleFunc("/saved-results", app.getSavedResultsHandler)
	http.HandleFunc("/admin/login", app.adminLoginHandler)
	http.HandleFunc("/admin/users", app.adminUsersHandler)
	http.HandleFunc("/admin/grant", app.adminGrantHandler)
	http.HandleFunc("/admin/logs", app.adminLogsHandler)
	http.HandleFunc("/admin/analytics", app.adminAnalyticsHandler)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	if !strings.HasPrefix(port, ":") {
		port = ":" + port
	}

	server := &http.Server{Addr: port}

	go func() {
		log.Printf("Starting server on port %s...\n", port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server failed: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGTERM, syscall.SIGINT)
	<-quit

	log.Println("Shutting down gracefully...")
	ctxShut, cancelShut := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancelShut()
	server.Shutdown(ctxShut)
	log.Println("Server stopped")
}
