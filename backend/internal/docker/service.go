package docker

import (
	"bufio"
	"context"
	"encoding/binary"
	"fmt"
	"io"
	"strings"
	"time"

	"docker-webview/internal/models"

	"github.com/docker/docker/api/types"
	"github.com/docker/docker/api/types/container"
	"github.com/docker/docker/api/types/events"
	"github.com/docker/docker/api/types/filters"
	"github.com/docker/docker/client"
)

// Service wraps the Docker client and provides methods for container operations
type Service struct {
	client *client.Client
}

// NewService creates a new Docker service
func NewService() (*Service, error) {
	cli, err := client.NewClientWithOpts(client.FromEnv, client.WithAPIVersionNegotiation())
	if err != nil {
		return nil, fmt.Errorf("failed to create Docker client: %w", err)
	}

	// Test the connection
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err = cli.Ping(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to connect to Docker daemon: %w", err)
	}

	return &Service{client: cli}, nil
}

// Close closes the Docker client connection
func (s *Service) Close() error {
	return s.client.Close()
}

// ListContainers returns all containers (running and stopped)
func (s *Service) ListContainers(ctx context.Context) ([]models.Container, error) {
	containers, err := s.client.ContainerList(ctx, container.ListOptions{All: true})
	if err != nil {
		return nil, fmt.Errorf("failed to list containers: %w", err)
	}

	result := make([]models.Container, 0, len(containers))
	for _, c := range containers {
		result = append(result, s.transformContainer(c))
	}

	return result, nil
}

// GetContainer returns a single container by ID
func (s *Service) GetContainer(ctx context.Context, id string) (*models.Container, error) {
	inspect, err := s.client.ContainerInspect(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("failed to inspect container: %w", err)
	}

	// Get the container from list to get consistent data
	containers, err := s.client.ContainerList(ctx, container.ListOptions{All: true})
	if err != nil {
		return nil, fmt.Errorf("failed to list containers: %w", err)
	}

	for _, c := range containers {
		if c.ID == inspect.ID {
			container := s.transformContainer(c)
			return &container, nil
		}
	}

	// Fallback: construct from inspect data
	name := inspect.Name
	if strings.HasPrefix(name, "/") {
		name = name[1:]
	}

	// Parse created time from string
	created, _ := time.Parse(time.RFC3339Nano, inspect.Created)

	return &models.Container{
		ID:      inspect.ID,
		Name:    name,
		Image:   inspect.Config.Image,
		Status:  inspect.State.Status,
		State:   inspect.State.Status,
		Created: created,
		Labels:  inspect.Config.Labels,
	}, nil
}

// StartContainer starts a container
func (s *Service) StartContainer(ctx context.Context, id string) error {
	if err := s.client.ContainerStart(ctx, id, container.StartOptions{}); err != nil {
		return fmt.Errorf("failed to start container: %w", err)
	}
	return nil
}

// StopContainer stops a container
func (s *Service) StopContainer(ctx context.Context, id string) error {
	timeout := 10 // seconds
	if err := s.client.ContainerStop(ctx, id, container.StopOptions{Timeout: &timeout}); err != nil {
		return fmt.Errorf("failed to stop container: %w", err)
	}
	return nil
}

// PauseContainer pauses a container
func (s *Service) PauseContainer(ctx context.Context, id string) error {
	if err := s.client.ContainerPause(ctx, id); err != nil {
		return fmt.Errorf("failed to pause container: %w", err)
	}
	return nil
}

// UnpauseContainer unpauses a container
func (s *Service) UnpauseContainer(ctx context.Context, id string) error {
	if err := s.client.ContainerUnpause(ctx, id); err != nil {
		return fmt.Errorf("failed to unpause container: %w", err)
	}
	return nil
}

// GetLogs returns container logs
func (s *Service) GetLogs(ctx context.Context, id string, tail string, since string) ([]models.LogEntry, error) {
	options := container.LogsOptions{
		ShowStdout: true,
		ShowStderr: true,
		Timestamps: true,
		Tail:       tail,
	}

	if since != "" {
		options.Since = since
	}

	reader, err := s.client.ContainerLogs(ctx, id, options)
	if err != nil {
		return nil, fmt.Errorf("failed to get container logs: %w", err)
	}
	defer reader.Close()

	return s.parseLogStream(reader)
}

// StreamLogs returns a reader for streaming container logs
// It only follows logs if the container is running
func (s *Service) StreamLogs(ctx context.Context, id string) (io.ReadCloser, bool, error) {
	// Check if container is running
	inspect, err := s.client.ContainerInspect(ctx, id)
	if err != nil {
		return nil, false, fmt.Errorf("failed to inspect container: %w", err)
	}

	isRunning := inspect.State.Running

	options := container.LogsOptions{
		ShowStdout: true,
		ShowStderr: true,
		Timestamps: true,
		Follow:     isRunning, // Only follow if container is running
		Tail:       "100",     // Start with last 100 lines
	}

	reader, err := s.client.ContainerLogs(ctx, id, options)
	if err != nil {
		return nil, false, fmt.Errorf("failed to stream container logs: %w", err)
	}

	return reader, isRunning, nil
}

// StreamEvents returns a channel of container events
func (s *Service) StreamEvents(ctx context.Context) (<-chan events.Message, <-chan error) {
	filterArgs := filters.NewArgs()
	filterArgs.Add("type", "container")

	options := events.ListOptions{
		Filters: filterArgs,
	}

	return s.client.Events(ctx, options)
}

// transformContainer converts Docker API container to our model
func (s *Service) transformContainer(c types.Container) models.Container {
	name := ""
	if len(c.Names) > 0 {
		name = c.Names[0]
		if strings.HasPrefix(name, "/") {
			name = name[1:]
		}
	}

	ports := make([]models.Port, 0, len(c.Ports))
	for _, p := range c.Ports {
		ports = append(ports, models.Port{
			PrivatePort: p.PrivatePort,
			PublicPort:  p.PublicPort,
			Type:        p.Type,
			IP:          p.IP,
		})
	}

	return models.Container{
		ID:      c.ID,
		Name:    name,
		Image:   c.Image,
		Status:  c.Status,
		State:   c.State,
		Created: time.Unix(c.Created, 0),
		Ports:   ports,
		Labels:  c.Labels,
	}
}

// parseLogStream parses Docker multiplexed log stream
func (s *Service) parseLogStream(reader io.Reader) ([]models.LogEntry, error) {
	var entries []models.LogEntry
	header := make([]byte, 8)

	for {
		_, err := io.ReadFull(reader, header)
		if err == io.EOF {
			break
		}
		if err != nil {
			// Try parsing as plain text (for containers with tty)
			return s.parsePlainLogs(reader, entries)
		}

		// Docker log header format:
		// [0] = stream type (0=stdin, 1=stdout, 2=stderr)
		// [1-3] = reserved
		// [4-7] = size (big endian uint32)
		streamType := header[0]
		size := binary.BigEndian.Uint32(header[4:8])

		if size == 0 {
			continue
		}

		payload := make([]byte, size)
		_, err = io.ReadFull(reader, payload)
		if err != nil {
			return entries, nil
		}

		stream := "stdout"
		if streamType == 2 {
			stream = "stderr"
		}

		line := string(payload)
		entry := s.parseLogLine(line, stream)
		if entry != nil {
			entries = append(entries, *entry)
		}
	}

	return entries, nil
}

// parsePlainLogs handles logs from containers with TTY attached
func (s *Service) parsePlainLogs(reader io.Reader, existing []models.LogEntry) ([]models.LogEntry, error) {
	scanner := bufio.NewScanner(reader)
	entries := existing

	for scanner.Scan() {
		line := scanner.Text()
		entry := s.parseLogLine(line, "stdout")
		if entry != nil {
			entries = append(entries, *entry)
		}
	}

	return entries, scanner.Err()
}

// parseLogLine parses a single log line with timestamp
func (s *Service) parseLogLine(line string, stream string) *models.LogEntry {
	line = strings.TrimSpace(line)
	if line == "" {
		return nil
	}

	// Docker log format with timestamp: "2024-01-15T10:30:00.123456789Z message"
	var timestamp time.Time
	var message string

	if len(line) > 30 && line[4] == '-' && line[10] == 'T' {
		// Try to parse timestamp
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
