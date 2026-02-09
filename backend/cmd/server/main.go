package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"docker-webview/internal/docker"
	"docker-webview/internal/handlers"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

func main() {
	// Initialize Docker service
	dockerService, err := docker.NewService()
	if err != nil {
		log.Fatalf("Failed to initialize Docker service: %v", err)
	}
	defer dockerService.Close()

	// Initialize handlers
	containerHandler := handlers.NewContainerHandler(dockerService)
	wsHandler := handlers.NewWebSocketHandler(dockerService)

	// Create router
	r := chi.NewRouter()

	// Middleware
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(60 * time.Second))
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://localhost:5173", "http://localhost:3000"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// API routes
	r.Route("/api", func(r chi.Router) {
		r.Route("/containers", func(r chi.Router) {
			r.Get("/", containerHandler.ListContainers)
			r.Get("/{id}", containerHandler.GetContainer)
			r.Get("/{id}/logs", containerHandler.GetLogs)
			r.Post("/{id}/start", containerHandler.StartContainer)
			r.Post("/{id}/stop", containerHandler.StopContainer)
			r.Post("/{id}/pause", containerHandler.PauseContainer)
			r.Post("/{id}/unpause", containerHandler.UnpauseContainer)
		})
	})

	// WebSocket routes
	r.Get("/ws/logs/{id}", wsHandler.StreamLogs)
	r.Get("/ws/events", wsHandler.StreamEvents)

	// Get port from environment or use default
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Starting server on :%s", port)
	if err := http.ListenAndServe(":"+port, r); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
