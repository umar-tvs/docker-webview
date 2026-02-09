.PHONY: all build build-frontend build-backend clean dev dev-frontend dev-backend help

# Binary name
BINARY_NAME=docker-webview

# Directories
FRONTEND_DIR=frontend
BACKEND_DIR=backend
STATIC_DIR=$(BACKEND_DIR)/cmd/server/static

# Default target
all: build

## build: Build the complete application (frontend + backend) into a single binary
build: build-frontend build-backend

## build-frontend: Build the frontend and copy to backend static directory
build-frontend:
	@echo "Building frontend..."
	cd $(FRONTEND_DIR) && npm install && npm run build
	@echo "Copying frontend build to backend..."
	rm -rf $(STATIC_DIR)
	mkdir -p $(STATIC_DIR)
	cp -r $(FRONTEND_DIR)/dist/* $(STATIC_DIR)/
	@echo "Frontend build complete!"

## build-backend: Build the Go backend binary
build-backend:
	@echo "Building backend..."
	cd $(BACKEND_DIR) && go build -o ../$(BINARY_NAME) ./cmd/server
	@echo "Backend build complete!"
	@echo "Binary created: $(BINARY_NAME)"

## clean: Remove build artifacts
clean:
	@echo "Cleaning..."
	rm -rf $(STATIC_DIR)
	rm -rf $(FRONTEND_DIR)/dist
	rm -rf $(FRONTEND_DIR)/node_modules
	rm -f $(BINARY_NAME)
	@echo "Clean complete!"

## dev: Run both frontend and backend in development mode (requires two terminals)
dev:
	@echo "To run in development mode, use two terminals:"
	@echo "  Terminal 1: make dev-backend"
	@echo "  Terminal 2: make dev-frontend"

## dev-frontend: Run frontend development server
dev-frontend:
	cd $(FRONTEND_DIR) && npm run dev

## dev-backend: Run backend development server
dev-backend:
	cd $(BACKEND_DIR) && go run ./cmd/server

## install-deps: Install all dependencies
install-deps:
	@echo "Installing frontend dependencies..."
	cd $(FRONTEND_DIR) && npm install
	@echo "Installing backend dependencies..."
	cd $(BACKEND_DIR) && go mod tidy
	@echo "Dependencies installed!"

## run: Run the built binary
run: 
	@if [ ! -f $(BINARY_NAME) ]; then \
		echo "Binary not found. Building first..."; \
		$(MAKE) build; \
	fi
	./$(BINARY_NAME)

## help: Show this help message
help:
	@echo "Docker Web Dashboard - Makefile Commands"
	@echo ""
	@echo "Usage: make [target]"
	@echo ""
	@echo "Targets:"
	@sed -n 's/^## //p' $(MAKEFILE_LIST) | column -t -s ':' | sed 's/^/  /'
