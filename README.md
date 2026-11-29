# Kubernetes Todo Platform

A container-ready full-stack Todo application built with **React + TypeScript (Vite)** and **Node.js + Express + TypeScript**, designed for progressive Kubernetes deployment with proper health/readiness/startup probes, structured logging, and graceful `SIGTERM` shutdown.

---

## Project Structure

```text
module-4/
├── .env.example
├── .gitignore
├── requirements.md
├── backend/
│   ├── src/
│   │   ├── config/          # Typed environment configuration
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── middleware/      # Validation, logging, 404, centralized error handler
│   │   ├── repositories/    # TodoRepository interface + InMemoryTodoRepository
│   │   ├── routes/          # Express routers (/api/todos, probes)
│   │   ├── services/        # Business logic & probe lifecycle state
│   │   ├── types/           # Domain & DTO interfaces
│   │   ├── utils/           # Structured JSON logger & AppError classes
│   │   ├── app.ts           # Express app factory
│   │   └── server.ts        # HTTP server & graceful shutdown
│   ├── tests/               # Vitest + Supertest API & probe tests
│   ├── Dockerfile
│   └── .dockerignore
└── frontend/
    ├── public/config.js     # Runtime configuration hook
    ├── src/
    │   ├── api/             # Typed fetch client & error handling
    │   ├── components/      # TodoForm, TodoItem
    │   ├── config/          # Runtime + build-time API URL resolution
    │   ├── types/           # Frontend Todo & error types
    │   ├── App.tsx
    │   └── main.tsx
    ├── tests/               # Vitest + React Testing Library tests
    ├── 40-runtime-config.sh # Container startup API_BASE_URL injector
    ├── nginx.conf           # Non-root Nginx SPA configuration
    ├── Dockerfile
    └── .dockerignore
```

---

## Configuration

Copy `.env.example` for local development (never commit `.env` or real secrets):

### Backend Environment Variables
| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, or `error` |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Max time (ms) to wait for in-flight requests during shutdown |
| `CORS_ORIGIN` | `*` | Allowed CORS origin(s), comma-separated |

### Frontend API Base URL Configuration
The frontend resolves the backend URL in the following order (with no hardcoded `localhost` in production logic):
1. **Runtime (Container Startup)**: `API_BASE_URL` environment variable passed to the frontend container, written to `/config.js` by `40-runtime-config.sh`.
2. **Build-time (Vite)**: `VITE_API_BASE_URL` passed during `npm run build` / `docker build --build-arg`.
3. **Fallback**: Empty string (`""`), issuing same-origin requests (e.g., `/api/todos` behind a reverse proxy or Kubernetes Ingress).

---

## Local Development

### Backend
```bash
cd backend
npm install
npm run dev
```
The API listens on `http://localhost:3000` by default.

### Frontend
```bash
cd frontend
npm install
VITE_API_BASE_URL=http://localhost:3000 npm run dev
```
The Vite dev server runs on `http://localhost:5173`.

---

## REST API Reference

### Todo Endpoints
| Method | Endpoint | Success Status | Description |
|---|---|---|---|
| `GET` | `/api/todos` | `200 OK` | List all todos |
| `POST` | `/api/todos` | `201 Created` | Create a todo (`title` required, 1–120 chars; `description` optional, max 1000 chars) |
| `GET` | `/api/todos/:id` | `200 OK` | Retrieve a single todo by ID |
| `PATCH` | `/api/todos/:id` | `200 OK` | Update `title`, `description`, and/or `completed` |
| `DELETE` | `/api/todos/:id` | `204 No Content` | Delete a todo |

### Error Response Format
All `4xx`/`5xx` errors return consistent JSON without leaking stack traces in production:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request body",
    "details": [{ "field": "title", "message": "Title must not be empty" }]
  }
}
```

---

## Kubernetes Probes: Liveness vs. Readiness vs. Startup

| Endpoint | Probe Type | Behaviour |
|---|---|---|
| `GET /healthz` | **Liveness** | Returns `200` when the Node.js process is functioning. Never depends on external services (such as a database) so transient downstream outages do not trigger unnecessary pod restarts. |
| `GET /readyz` | **Readiness** | Returns `200` when startup is complete, the app is not shutting down, and registered dependency checks (`repository.ping()`) pass. Returns `503` during graceful shutdown or dependency failure so Kubernetes stops routing traffic. |
| `GET /startup` | **Startup** | Returns `503` while the server is initializing and `200` once listening. |

### Graceful Shutdown
On `SIGTERM` or `SIGINT`:
1. `HealthService.markShuttingDown()` immediately flips `/readyz` to `503`.
2. `server.close()` stops accepting new connections and drains in-flight requests.
3. A `SHUTDOWN_TIMEOUT_MS` timer forces exit with code `1` if connections hang.

---

## Running Tests

### Backend Tests
```bash
cd backend
npm test
```

### Frontend Tests
```bash
cd frontend
npm test
```

---

## Container Build & Run

### 1. Build Images
```bash
docker build -t k8s-todo-backend:1.0.0 ./backend
docker build -t k8s-todo-frontend:1.0.0 ./frontend
```

### 2. Run Containers Locally
Create a shared Docker network and run both containers:
```bash
docker network create todo-net

docker run -d --name todo-backend \
  --network todo-net \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e LOG_LEVEL=info \
  -e CORS_ORIGIN=http://localhost:8080 \
  k8s-todo-backend:1.0.0

docker run -d --name todo-frontend \
  --network todo-net \
  -p 8080:8080 \
  -e API_BASE_URL=http://localhost:3000 \
  k8s-todo-frontend:1.0.0
```
Open `http://localhost:8080` in your browser. Both containers run as non-root users (`node` in backend, UID `101` in `nginx-unprivileged` for frontend).
