package handlers

import (
	"encoding/json"
	"net/http"

	"docker-webview/internal/docker"
	"docker-webview/internal/models"

	"github.com/go-chi/chi/v5"
)

// ContainerHandler handles container-related HTTP requests
type ContainerHandler struct {
	dockerService *docker.Service
}

// NewContainerHandler creates a new container handler
func NewContainerHandler(ds *docker.Service) *ContainerHandler {
	return &ContainerHandler{dockerService: ds}
}

// ListContainers returns all containers
func (h *ContainerHandler) ListContainers(w http.ResponseWriter, r *http.Request) {
	containers, err := h.dockerService.ListContainers(r.Context())
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    containers,
	})
}

// GetContainer returns a single container by ID
func (h *ContainerHandler) GetContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		respondError(w, http.StatusBadRequest, "container ID is required")
		return
	}

	container, err := h.dockerService.GetContainer(r.Context(), id)
	if err != nil {
		respondError(w, http.StatusNotFound, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    container,
	})
}

// GetLogs returns container logs
func (h *ContainerHandler) GetLogs(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		respondError(w, http.StatusBadRequest, "container ID is required")
		return
	}

	// Get query parameters
	tail := r.URL.Query().Get("tail")
	if tail == "" {
		tail = "100" // Default to last 100 lines
	}

	since := r.URL.Query().Get("since")

	logs, err := h.dockerService.GetLogs(r.Context(), id, tail, since)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    logs,
	})
}

// StartContainer starts a container
func (h *ContainerHandler) StartContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		respondError(w, http.StatusBadRequest, "container ID is required")
		return
	}

	if err := h.dockerService.StartContainer(r.Context(), id); err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    map[string]string{"message": "Container started successfully"},
	})
}

// StopContainer stops a container
func (h *ContainerHandler) StopContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		respondError(w, http.StatusBadRequest, "container ID is required")
		return
	}

	if err := h.dockerService.StopContainer(r.Context(), id); err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    map[string]string{"message": "Container stopped successfully"},
	})
}

// PauseContainer pauses a container
func (h *ContainerHandler) PauseContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		respondError(w, http.StatusBadRequest, "container ID is required")
		return
	}

	if err := h.dockerService.PauseContainer(r.Context(), id); err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    map[string]string{"message": "Container paused successfully"},
	})
}

// UnpauseContainer unpauses a container
func (h *ContainerHandler) UnpauseContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		respondError(w, http.StatusBadRequest, "container ID is required")
		return
	}

	if err := h.dockerService.UnpauseContainer(r.Context(), id); err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, models.APIResponse{
		Success: true,
		Data:    map[string]string{"message": "Container unpaused successfully"},
	})
}

// respondJSON sends a JSON response
func respondJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

// respondError sends an error response
func respondError(w http.ResponseWriter, status int, message string) {
	respondJSON(w, status, models.APIResponse{
		Success: false,
		Error:   message,
	})
}
