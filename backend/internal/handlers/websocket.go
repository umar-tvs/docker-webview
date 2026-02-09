package handlers

import (
	"bufio"
	"context"
	"encoding/binary"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"docker-webview/internal/docker"
	"docker-webview/internal/models"

	"github.com/go-chi/chi/v5"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		origin := r.Header.Get("Origin")
		// Allow connections from localhost (any port) for development and production
		return strings.HasPrefix(origin, "http://localhost:") ||
			strings.HasPrefix(origin, "http://127.0.0.1:") ||
			origin == ""  // Allow when served from same origin (no Origin header)
	},
}

// WebSocketHandler handles WebSocket connections for real-time updates
type WebSocketHandler struct {
	dockerService *docker.Service
}

// NewWebSocketHandler creates a new WebSocket handler
func NewWebSocketHandler(ds *docker.Service) *WebSocketHandler {
	return &WebSocketHandler{dockerService: ds}
}

// StreamLogs streams container logs over WebSocket
func (h *WebSocketHandler) StreamLogs(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "container ID is required", http.StatusBadRequest)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}
	defer conn.Close()

	// Create a context that cancels when the client disconnects
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	// Handle client disconnection
	go func() {
		for {
			_, _, err := conn.ReadMessage()
			if err != nil {
				cancel()
				return
			}
		}
	}()

	// Start streaming logs
	reader, isRunning, err := h.dockerService.StreamLogs(ctx, id)
	if err != nil {
		log.Printf("Failed to stream logs: %v", err)
		conn.WriteJSON(map[string]string{"error": err.Error()})
		return
	}
	defer reader.Close()

	// Send initial status message
	conn.WriteJSON(map[string]interface{}{
		"type":      "status",
		"isRunning": isRunning,
	})

	// Stream logs to WebSocket
	h.streamLogsToWebSocket(ctx, conn, reader)

	// Send end message when stream completes (for stopped containers)
	if !isRunning {
		conn.WriteJSON(map[string]interface{}{
			"type": "end",
		})
	}
}

// streamLogsToWebSocket reads from Docker log stream and sends to WebSocket
func (h *WebSocketHandler) streamLogsToWebSocket(ctx context.Context, conn *websocket.Conn, reader io.ReadCloser) {
	header := make([]byte, 8)

	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		// Read Docker log header
		_, err := io.ReadFull(reader, header)
		if err != nil {
			if err != io.EOF && ctx.Err() == nil {
				log.Printf("Error reading log header: %v", err)
			}
			// Try plain text parsing
			h.streamPlainLogsToWebSocket(ctx, conn, reader)
			return
		}

		// Parse header
		streamType := header[0]
		size := binary.BigEndian.Uint32(header[4:8])

		if size == 0 {
			continue
		}

		// Read payload
		payload := make([]byte, size)
		_, err = io.ReadFull(reader, payload)
		if err != nil {
			if err != io.EOF && ctx.Err() == nil {
				log.Printf("Error reading log payload: %v", err)
			}
			return
		}

		stream := "stdout"
		if streamType == 2 {
			stream = "stderr"
		}

		line := string(payload)
		entry := parseLogLine(line, stream)
		if entry != nil {
			if err := conn.WriteJSON(entry); err != nil {
				if ctx.Err() == nil {
					log.Printf("Error writing to WebSocket: %v", err)
				}
				return
			}
		}
	}
}

// streamPlainLogsToWebSocket handles logs from TTY containers
func (h *WebSocketHandler) streamPlainLogsToWebSocket(ctx context.Context, conn *websocket.Conn, reader io.ReadCloser) {
	scanner := bufio.NewScanner(reader)

	for scanner.Scan() {
		select {
		case <-ctx.Done():
			return
		default:
		}

		line := scanner.Text()
		entry := parseLogLine(line, "stdout")
		if entry != nil {
			if err := conn.WriteJSON(entry); err != nil {
				if ctx.Err() == nil {
					log.Printf("Error writing to WebSocket: %v", err)
				}
				return
			}
		}
	}
}

// StreamEvents streams container events over WebSocket
func (h *WebSocketHandler) StreamEvents(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}
	defer conn.Close()

	// Create a context that cancels when the client disconnects
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	// Handle client disconnection
	go func() {
		for {
			_, _, err := conn.ReadMessage()
			if err != nil {
				cancel()
				return
			}
		}
	}()

	// Start streaming events
	eventChan, errChan := h.dockerService.StreamEvents(ctx)

	for {
		select {
		case <-ctx.Done():
			return
		case err := <-errChan:
			if err != nil && ctx.Err() == nil {
				log.Printf("Error streaming events: %v", err)
				conn.WriteJSON(map[string]string{"error": err.Error()})
			}
			return
		case event := <-eventChan:
			// Convert to our event model
			containerEvent := models.ContainerEvent{
				Type:        string(event.Type),
				Action:      string(event.Action),
				ContainerID: event.Actor.ID,
				Timestamp:   time.Unix(event.Time, event.TimeNano),
			}

			// Get container name from attributes
			if name, ok := event.Actor.Attributes["name"]; ok {
				containerEvent.Name = name
			}

			data, err := json.Marshal(containerEvent)
			if err != nil {
				log.Printf("Error marshaling event: %v", err)
				continue
			}

			if err := conn.WriteMessage(websocket.TextMessage, data); err != nil {
				if ctx.Err() == nil {
					log.Printf("Error writing event to WebSocket: %v", err)
				}
				return
			}
		}
	}
}

// parseLogLine parses a single log line with timestamp
func parseLogLine(line string, stream string) *models.LogEntry {
	line = strings.TrimSpace(line)
	if line == "" {
		return nil
	}

	var timestamp time.Time
	var message string

	// Docker log format with timestamp: "2024-01-15T10:30:00.123456789Z message"
	if len(line) > 30 && line[4] == '-' && line[10] == 'T' {
		spaceIdx := strings.Index(line, " ")
		if spaceIdx > 0 {
			ts, err := time.Parse(time.RFC3339Nano, line[:spaceIdx])
			if err == nil {
				timestamp = ts
				message = line[spaceIdx+1:]
			} else {
				timestamp = time.Now()
				message = line
			}
		} else {
			timestamp = time.Now()
			message = line
		}
	} else {
		timestamp = time.Now()
		message = line
	}

	return &models.LogEntry{
		Timestamp: timestamp,
		Stream:    stream,
		Message:   message,
	}
}
