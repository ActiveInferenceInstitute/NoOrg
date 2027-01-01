# Operations

## Local execution

```bash
npm run install:locked
cp .env.example .env
npm run validate
npm run units:manifest:diff
npm run api:openapi:check
node --env-file=.env dist/index.js
```

Run the client checks in a second terminal. Set `NOORG_HTTP_AUTH_TOKEN` in that
shell to the value configured for the server before sending authenticated requests.

```bash
curl http://localhost:3000/health
curl http://localhost:3000/ready
curl http://localhost:3000/metrics

# With NOORG_HTTP_AUTH_TOKEN configured:
curl -H "Authorization: Bearer $NOORG_HTTP_AUTH_TOKEN" http://localhost:3000/v1/tasks

# Idempotent task submission with a deadline:
curl -X POST -H "Authorization: Bearer $NOORG_HTTP_AUTH_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Analyze","description":"Analyze input","input":"text","idempotencyKey":"analyze-1","deadlineAt":"2030-01-01T00:00:00.000Z"}' \
  http://localhost:3000/v1/tasks
```

## Container deployment

The repository ships a multi-stage `Dockerfile` (Node 24, non-root runtime user, `dist/` only) and a `docker-compose.yml` that wires the documented configuration:

```bash
cp .env.example .env
# Set NOORG_HTTP_AUTH_TOKEN in .env before starting the container.
docker compose up --build
```

Compose binds `${NOORG_PORT:-3000}`, loads `.env`, sets `NODE_ENV=production`, forces `NOORG_HOST=0.0.0.0`, points `NOORG_STATE_PATH` at the named `noorg-data` volume, and health-checks `GET /ready` every 10 seconds. The `container` job in the heavy CI workflow (`.github/workflows/heavy.yml`) builds the same image and waits on the readiness probe before declaring success. The service refuses to start without `NOORG_HTTP_AUTH_TOKEN`.

## HTTP hardening

The HTTP server bounds its request surface regardless of the deployment host. It sets explicit header, request, and keep-alive timeouts; caps concurrent in-flight requests (rejecting excess with `503 SERVER_BUSY`); and throttles repeated authentication failures per client (returning `429 AUTH_RATE_LIMITED` after the threshold within a window). A successful authenticated request resets that client's failure counter. These bounds are part of the server construction and apply in production where the API binds to `0.0.0.0`.

## State

State is stored in the configured runtime data path. Writes use a process lock, a temporary file, and atomic rename. The current state envelope is schema version `2` with a monotonic revision; version `1` is migrated at load and invalid state fails startup rather than silently resetting data.

## Shutdown

Send `SIGTERM` or `SIGINT`. The server stops accepting connections, the coordinator cancels active work, pending state is flushed, providers and agents close, and the process sets a non-zero exit code only when shutdown fails.

## Live provider validation

```bash
NOORG_LLM_PROVIDER=openai OPENAI_API_KEY=... npm run test:live
```

This command makes a network request and is intentionally separate from ordinary validation.

## Manuscript release

The source manuscript is under `docs/manuscript/`. Generated evidence, figures, hydrated chapters, HTML, PDF, provenance, and checksums are written under ignored `docs/manuscript/output/` and uploaded by CI as artifacts.

Production binds to `0.0.0.0` by default and requires `NOORG_HTTP_AUTH_TOKEN`. Development binds to `127.0.0.1` unless `NOORG_HOST` is explicitly set.

```bash
npm run manuscript:check
```

Before changing organizational content, inspect the manifest diff and update the reviewed per-file digests only after review. Before changing HTTP routes or request fields, regenerate the OpenAPI description with `npm run api:openapi` and commit the resulting contract together with source and tests.
