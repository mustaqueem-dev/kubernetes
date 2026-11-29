# Todo Platform — Updated Project Requirements

**Project status:** Requirements update before Module 7.11  
**Application:** Existing simple Todo application  
**Kubernetes namespace:** `todo-platform`  
**Current project workspace:** `~/Desktop/kubernetes-lab/module-4`

## 1. Goal

Keep the application simple from the user's perspective, but evolve its backend infrastructure to use:

- **PostgreSQL** as the primary persistent database.
- **Redis** for caching and short-lived fast-access data.
- **Kubernetes persistent storage** for stateful components.

After the application and its database/cache integration are ready, we will complete the Kubernetes Production Storage Project (Module 7.11) using this same Todo application.

## 2. Application scope

Do not turn this into a large task-management product. Keep the existing Todo features and UI.

### Existing core functionality

- Create a Todo.
- List Todos.
- Update a Todo.
- Mark a Todo as completed/incomplete.
- Delete a Todo.
- Health and readiness endpoints.

### Backend API

Preserve the existing API contract wherever practical:

- `GET /api/todos`
- `POST /api/todos`
- `GET /api/todos/:id`
- `PUT /api/todos/:id`
- `DELETE /api/todos/:id`
- `GET /healthz`
- `GET /readyz`

If the current application uses slightly different routes or request/response shapes, inspect and preserve its existing contract rather than changing the frontend unnecessarily.

## 3. PostgreSQL requirements

PostgreSQL is the **source of truth** for Todo records.

- Store Todo records in PostgreSQL; do not use a JSON file as the production data store.
- Create a clear schema with an appropriate primary key, title/content fields, completion status, and timestamps.
- Use parameterized queries or a safe query library; never build SQL by concatenating untrusted input.
- Add database connection pooling with sensible limits.
- Add migrations or a repeatable schema-initialization process.
- Backend readiness must report not-ready when PostgreSQL is unavailable.
- Liveness should not unnecessarily fail just because a temporary database outage occurs.
- Handle connection errors and graceful shutdown cleanly.

## 4. Redis requirements

Redis is used as a **cache**, not as the authoritative Todo database.

Initial, deliberately limited use:

- Cache `GET /api/todos` responses.
- Invalidate or refresh the relevant cache after create, update, completion-status change, or delete.
- Use a configurable TTL.
- If Redis is temporarily unavailable, the application should continue to serve Todo operations from PostgreSQL where safe; cache failure must not cause data loss.
- Do not store passwords, access tokens, or other secrets in Redis.
- Avoid adding sessions, queues, pub/sub, or extra Redis features unless a later requirement needs them.

## 5. Configuration and secrets

Use Kubernetes ConfigMaps for non-sensitive configuration, for example:

- Application environment and log level.
- PostgreSQL host, port, database name, and pool settings.
- Redis host, port, and cache TTL.

Use Kubernetes Secrets for sensitive values, for example:

- PostgreSQL application-user password.
- Redis password, only if Redis authentication is enabled.

Security requirements:

- Never commit real credentials to Git.
- Never paste secret values into chat or logs.
- Do not treat Base64 encoding as encryption.
- Restrict Secret access with RBAC.
- Use encryption at rest in a production cluster.
- Keep credentials out of container images and source code.

## 6. Kubernetes architecture target

```text
Browser
  |
  v
Frontend Service
  |
  v
Frontend Pods (React + Nginx)
  |
  | /api/* reverse proxy
  v
Backend Service
  |
  v
Backend Pods (Node.js + Express)
  |                         |
  | SQL                     | cache
  v                         v
PostgreSQL Service       Redis Service
  |                         |
  v                         v
PostgreSQL Pod(s)         Redis Pod(s)
  |                         |
  v                         v
PVC-backed storage       PVC-backed storage
```

This is a logical target, not a claim that every component must have multiple replicas in the local Kind lab. We will choose replica counts and storage behavior that the single-machine lab can realistically support.

## 7. Storage project requirements — Module 7.11

Once PostgreSQL and Redis are integrated and the application works, use the Todo Platform to practice:

1. Storage architecture and data-flow design.
2. StorageClass inspection and selection.
3. PersistentVolume and PersistentVolumeClaim behavior.
4. Dynamic provisioning, where supported by the selected Kind storage provisioner.
5. PostgreSQL data directory mounted from a PVC.
6. Redis persistence configuration and PVC, if persistence is enabled for the selected Redis setup.
7. Pod recreation testing.
8. StatefulSet and headless-Service concepts where appropriate.
9. Backup and restore verification.
10. Storage security, permissions, capacity, and troubleshooting.

**Persistence acceptance criteria:**

- Create Todo records through the application.
- Confirm records are stored in PostgreSQL.
- Recreate or replace the PostgreSQL Pod without deleting its PVC.
- Confirm the Todo records still exist after PostgreSQL becomes ready.
- Verify Redis cache behavior separately; Redis cache loss must not mean Todo data loss.
- If Redis persistence is configured, test its PVC behavior separately from PostgreSQL.

Never run `kubectl delete pvc`, `kubectl delete pv`, or a volume cleanup command as part of a routine Pod-recreation test. Review reclaim policies and backup state before any destructive storage operation.

## 8. Implementation sequence

We will follow this order and not skip ahead:

| Step | Work | Completion condition |
|---|---|---|
| 1 | Inspect current Todo app and its existing API/data layer | Current behavior and files understood |
| 2 | Update backend for PostgreSQL | CRUD works against PostgreSQL |
| 3 | Add database schema/migrations and health behavior | Schema is reproducible; readiness is meaningful |
| 4 | Add Redis caching | Cache hit/miss and invalidation verified |
| 5 | Update ConfigMaps and Secrets | No credentials hardcoded or committed |
| 6 | Build and test updated images locally | Frontend and backend work locally with PostgreSQL and Redis |
| 7 | Deploy PostgreSQL and Redis to Kind | Services and workloads become healthy |
| 8 | Integrate and verify the full Todo application in Kubernetes | Browser/API CRUD works end-to-end |
| 9 | Begin Module 7.11 Production Storage Project | PV/PVC/storage work starts only after integration |
| 10 | Run persistence, backup/restore, and final audit | Acceptance criteria pass |

## 9. Out of scope for this version

To keep the learning project focused, do not add these unless explicitly requested:

- Microservices split.
- Kafka or message brokers.
- Elasticsearch.
- Authentication and role-based access.
- Multi-tenant Todo accounts.
- Complex distributed Redis clustering.
- Production high availability across multiple physical nodes.

## 10. Definition of done

The application upgrade is complete when:

- Existing Todo UI still works.
- CRUD operations persist in PostgreSQL.
- Redis caches the selected read path and invalidates stale entries after writes.
- The app behaves sensibly when Redis is unavailable.
- Kubernetes configuration and credentials are separated correctly.
- PostgreSQL and Redis are healthy and reachable through Kubernetes Services.
- The application works end-to-end in the `todo-platform` namespace.

The **Production Storage Project (Module 7.11)** is complete only after its own persistence, Pod recreation, backup/restore, and storage-security checks have been verified.

---

## Important project rule

**We will first upgrade and verify the application with PostgreSQL and Redis. Then we will complete Module 7.11 using that same application.** The application upgrade is preparation for the storage project; it does not itself count as completing the production storage project.
