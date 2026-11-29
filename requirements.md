# Kubernetes Todo Platform — Application Specification

## 1. Project Objective

Build a realistic, containerizable Todo application for Kubernetes learning.

The application consists of:
- React frontend
- Node.js + Express backend
- REST API
- Kubernetes-compatible health and readiness endpoints

The application must be suitable for progressive Kubernetes deployment and production-oriented engineering practice.

## 2. Technology Stack

### Frontend
- React
- TypeScript
- Vite
- Responsive, functional interface
- Production build served through Nginx

### Backend
- Node.js LTS
- Express.js
- TypeScript
- REST API
- JSON request/response format

### Initial Data Layer
- In-memory repository for the initial version.
- Keep the data-access layer abstracted so PostgreSQL can be introduced later without rewriting API routes.
- Do not use a database in the initial version.

## 3. Todo Data Model

Each Todo should contain:

- id: unique string
- title: required string
- description: optional string
- completed: boolean
- createdAt: ISO timestamp
- updatedAt: ISO timestamp

Validation:
- Title must not be empty.
- Title must have a reasonable maximum length.
- Invalid requests must return appropriate HTTP status codes.
- Missing Todo IDs must return 404.

## 4. Backend API Requirements

| Method | Endpoint | Behaviour |
|---|---|---|
| GET | /api/todos | List all todos |
| POST | /api/todos | Create a todo |
| GET | /api/todos/:id | Retrieve one todo |
| PATCH | /api/todos/:id | Update todo fields |
| DELETE | /api/todos/:id | Delete a todo |
| GET | /healthz | Liveness health check |
| GET | /readyz | Readiness check |
| GET | /startup | Startup check  |

Use appropriate HTTP status codes:
- 200: Successful request
- 201: Resource created
- 204: Successful deletion
- 400: Invalid input
- 404: Resource not found
- 500: Unexpected server error
- 503: Application not ready

Use consistent JSON error responses. Never expose stack traces or secrets in production responses.

## 5. Kubernetes Probe Requirements

### Liveness — GET /healthz
- Return HTTP 200 when the application process is functioning.
- Must not depend on external services or perform expensive operations.
- Return a failure status only when the process cannot continue functioning correctly.

### Readiness — GET /readyz
- Return HTTP 200 when the application can accept traffic.
- Return HTTP 503 when the application is not ready.
- Design the readiness logic so that a future database dependency can be checked.
- Avoid making liveness depend on database availability.

Document the difference between liveness and readiness.

## 6. Frontend Requirements

Provide a functional React interface with:

- Todo list
- Create Todo form
- Edit Todo
- Mark Todo complete/incomplete
- Delete Todo
- Loading indicator
- Empty state
- Error state
- API request failure handling

Frontend must communicate with the backend using a configurable API base URL.

Do not hardcode localhost into production application logic.

## 7. Application Configuration

Backend configuration through environment variables:
- PORT
- NODE_ENV
- LOG_LEVEL

Frontend API base URL should be configurable at build or deployment time, with the chosen approach documented.

Never commit credentials, tokens, or private configuration.

## 8. Logging and Error Handling

- Log application startup and shutdown.
- Use structured logs where practical.
- Do not log secrets or sensitive request data.
- Handle SIGTERM gracefully.
- Stop accepting new requests during shutdown.
- Close the HTTP server cleanly.
- Use a configurable graceful shutdown timeout.
- Handle unexpected errors safely.

## 9. Containerization Requirements

Provide:
- Separate frontend and backend Dockerfiles.
- Multi-stage production builds.
- Minimal production images.
- Non-root execution wherever supported.
- Correct signal handling.
- `.dockerignore` files.
- `.gitignore` files.
- Health-check documentation.

Do not include Kubernetes YAML manifests in this implementation task.

## 10. Testing Requirements

Backend:
- API endpoint tests
- Input validation tests
- Not-found tests
- Health endpoint tests
- Readiness endpoint tests
- Error-handling tests

Frontend:
- Basic component tests
- Todo interaction tests
- API error-state tests

## 11. Documentation and Deliverables

Provide:
- Complete source code
- Project directory structure
- Backend Dockerfile
- Frontend Dockerfile
- Environment variable example file without real secrets
- README with setup instructions
- API documentation
- Health/readiness probe documentation
- Testing instructions
- Container build and run instructions

## 12. Scope Restrictions

For the initial version:
- No authentication or authorization.
- No PostgreSQL yet.
- No Redis.
- No microservices.
- No Kubernetes manifests.
- No unnecessary enterprise complexity.

Keep the code modular, readable, testable, and ready for future PostgreSQL integration.

## 13. Acceptance Criteria

The implementation is accepted when:

1. Frontend runs and communicates with backend.
2. All Todo CRUD operations work.
3. `/healthz` returns HTTP 200 when the process is healthy.
4. `/readyz` correctly reports readiness.
5. `/startup` correctly reports startup status.
6. Backend handles SIGTERM gracefully.
7. Frontend and backend build into separate Docker images.
8. Application runs locally using containers.
9. README documents all setup and operational requirements.