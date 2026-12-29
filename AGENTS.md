# NoOrg engineering guide

NoOrg targets Node.js 22 and 24. Use the TypeScript 7 compiler through the build and type-check scripts. Jest and ESLint use the TypeScript 5.8 API. Edit source in `src/` and leave generated output uncommitted.

## Runtime rules

- All agents implement the typed `Agent` contract through `AbstractAgent`.
- All external model calls pass through `LLMProvider` and return schema-validated data.
- All task transitions pass through `TaskRepository`.
- All dependencies are constructor-injected.
- All background resources expose a shutdown path.
- Errors are structured and actionable; secrets are never logged.

## Verification

`./run.sh` is the gate entry point; `./run.sh --list` prints every arm and the [validation gate](docs/development/gate.md) explains what each one proves. Run `npm run test:fast` for the unit loop and `./run.sh all` (the same set as `npm run validate`: type check, lint, format, tests with coverage, repository validators, and build) before handing off work; run `./run.sh all security gnn` to include the security and GNN conformance arms locally. Live provider checks require an explicit OpenAI profile and are never part of the ordinary local test command.

## Repository layout

- `src/agents/` executable agent implementations
- `src/config/` environment and runtime configuration loading
- `src/content/` reviewed organizational corpus access and integrity manifest
- `src/coordination/` task scheduling and lifecycle
- `src/domain/` shared types, errors, clock, and redaction helpers
- `src/events/` lifecycle event publication
- `src/http/` HTTP server, routes, and authentication
- `src/logging/` structured logging
- `src/metrics/` runtime counters and readiness reporting
- `src/providers/` local and OpenAI provider adapters
- `src/state/` versioned state stores
- `src/tasks/` task state machine persistence
- `tests/` TypeScript unit and integration tests
- `units/` organizational domain content
- `docs/` maintained product documentation

Each maintained directory carries a local guide: `src/`, `tests/`, and `scripts/` have their own `README.md`, and `src/`, `tests/`, `.github/`, `.obsidian/`, `scripts/`, and `units/` carry folder-level `AGENTS.md` files.

The manuscript source is under `docs/manuscript/`. Run `npm run manuscript:check` when publication artifacts are in scope. Its generated output is ignored and must not be edited or committed.
