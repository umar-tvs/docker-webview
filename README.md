# Docker Web Dashboard

A web-based Docker management dashboard built with Go and React. Provides a Docker Desktop-like experience for managing containers.

## Features

- View all running and stopped containers
- Start, stop, pause, and unpause containers
- Real-time log streaming via WebSocket
- Search/filter logs
- Container status with visual indicators
- Auto-refresh with real-time event updates

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     React Frontend                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ Container   │  │ Log Viewer  │  │ WebSocket Client    │ │
│  │ List        │  │ + Search    │  │ (Events + Logs)     │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            │
                    REST API / WebSocket
                            │
┌─────────────────────────────────────────────────────────────┐
│                      Go Backend                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ Chi Router  │  │ Handlers    │  │ WebSocket Hub       │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
│                            │                                │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Docker SDK Service                      │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                    Docker Socket
                            │
┌─────────────────────────────────────────────────────────────┐
│                     Docker Daemon                           │
└─────────────────────────────────────────────────────────────┘
```

## Tech Stack

### Backend
- **Go** - Backend language
- **Chi** - HTTP router
- **Docker SDK** - Official Docker Go client
- **Gorilla WebSocket** - WebSocket support

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **TanStack Query** - Data fetching and caching
- **Lucide React** - Icons

## Prerequisites

- Go 1.21+
- Node.js 18+
- Docker running on the host

## Getting Started

### Backend

```bash
cd backend

# Install dependencies
go mod tidy

# Run the server
go run cmd/server/main.go
```

The backend will start on `http://localhost:8080`.

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

The frontend will start on `http://localhost:5173`.

## Production Build

Build a single binary that includes the frontend:

```bash
make build
```

This will:
1. Build the React frontend
2. Copy the build output to `backend/cmd/server/static/`
3. Build the Go binary with embedded frontend

Run the production build:

```bash
./docker-webview
```

Or build and run in one command:

```bash
make run
```

### Makefile Commands

| Command | Description |
|---------|-------------|
| `make build` | Build complete application (frontend + backend) |
| `make build-frontend` | Build only the frontend |
| `make build-backend` | Build only the backend binary |
| `make run` | Build (if needed) and run the binary |
| `make clean` | Remove all build artifacts |
| `make dev-frontend` | Run frontend dev server |
| `make dev-backend` | Run backend dev server |
| `make install-deps` | Install all dependencies |
| `make help` | Show all available commands |

## API Endpoints

### REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/containers` | List all containers |
| GET | `/api/containers/:id` | Get container details |
| GET | `/api/containers/:id/logs` | Get container logs |
| POST | `/api/containers/:id/start` | Start container |
| POST | `/api/containers/:id/stop` | Stop container |
| POST | `/api/containers/:id/pause` | Pause container |
| POST | `/api/containers/:id/unpause` | Unpause container |

### WebSocket

| Endpoint | Description |
|----------|-------------|
| `/ws/logs/:id` | Stream real-time logs for a container |
| `/ws/events` | Stream container state change events |

## Project Structure

```
docker-webview/
├── backend/
│   ├── cmd/server/main.go        # Entry point
│   └── internal/
│       ├── docker/service.go     # Docker SDK wrapper
│       ├── handlers/
│       │   ├── containers.go     # REST handlers
│       │   └── websocket.go      # WebSocket handlers
│       └── models/container.go   # Data models
├── frontend/
│   ├── src/
│   │   ├── api/client.ts         # API client
│   │   ├── components/           # React components
│   │   ├── hooks/                # Custom hooks
│   │   ├── types/                # TypeScript types
│   │   ├── App.tsx               # Main app
│   │   └── main.tsx              # Entry point
│   └── vite.config.ts            # Vite config
└── README.md
```

## Environment Variables

### Backend

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | Server port |
| `DOCKER_HOST` | `unix:///var/run/docker.sock` | Docker daemon socket |

### Using with Colima

If you're using Colima instead of Docker Desktop, set the `DOCKER_HOST` environment variable:

```bash
export DOCKER_HOST=unix://$HOME/.colima/default/docker.sock
```

Or run the server with:

```bash
DOCKER_HOST=unix://$HOME/.colima/default/docker.sock go run cmd/server/main.go
```

## Development

### Running Both Services

Terminal 1 (Backend):
```bash
cd backend && go run cmd/server/main.go
```

Terminal 2 (Frontend):
```bash
cd frontend && npm run dev
```

The frontend dev server is configured to proxy API requests to the backend.

## License

MIT
