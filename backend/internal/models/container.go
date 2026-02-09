package models

import "time"

// Container represents a Docker container with relevant information
type Container struct {
	ID        string            `json:"id"`
	Name      string            `json:"name"`
	Image     string            `json:"image"`
	Status    string            `json:"status"`
	State     string            `json:"state"`
	Created   time.Time         `json:"created"`
	Ports     []Port            `json:"ports"`
	Labels    map[string]string `json:"labels,omitempty"`
}

// Port represents a container port mapping
type Port struct {
	PrivatePort uint16 `json:"privatePort"`
	PublicPort  uint16 `json:"publicPort,omitempty"`
	Type        string `json:"type"`
	IP          string `json:"ip,omitempty"`
}

// ContainerAction represents a container control action
type ContainerAction string

const (
	ActionStart   ContainerAction = "start"
	ActionStop    ContainerAction = "stop"
	ActionPause   ContainerAction = "pause"
	ActionUnpause ContainerAction = "unpause"
)

// LogEntry represents a single log line
type LogEntry struct {
	Timestamp time.Time `json:"timestamp"`
	Stream    string    `json:"stream"` // "stdout" or "stderr"
	Message   string    `json:"message"`
}

// ContainerEvent represents a container state change event
type ContainerEvent struct {
	Type        string    `json:"type"`
	Action      string    `json:"action"`
	ContainerID string    `json:"containerId"`
	Name        string    `json:"name,omitempty"`
	Timestamp   time.Time `json:"timestamp"`
}

// APIResponse is a generic API response wrapper
type APIResponse struct {
	Success bool        `json:"success"`
	Data    interface{} `json:"data,omitempty"`
	Error   string      `json:"error,omitempty"`
}
