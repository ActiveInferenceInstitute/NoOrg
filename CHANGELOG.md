# Changelog

## Unreleased

- Moved the `container` and `manuscript-source` CI jobs into `.github/workflows/heavy.yml`, where they run only on matching path changes, a nightly schedule, or manual dispatch; the always-on `.github/workflows/ci.yml` keeps `quality`, `test`, `security`, `gnn-conformance`, and the manual `live-provider` job.
- Retained task charges for refused and schema-invalid OpenAI responses, including overlapping requests.
- Counted short and Unicode words in local analysis and removed the argument-count limit from numeric column statistics.

- Added `npm run install:locked` for development, CI and both container stages. It checks dependency hooks against reviewed lockfile paths and versions, then installs with lifecycle scripts disabled. The manuscript job installs Chrome headless shell separately.
- Made `scripts/gnn-conformance.py` fail closed: the GNN type checker returns `True`, `2` (invalid files or none found) or `False`, and only `True` now passes. Syntax checks pass `is_content=True`, and the printed receipt gains a `scope` field with a source-dependent `result` (`repository-content-passed` for repository sketches, `pinned-exemplar-baseline-passed` for the pinned exemplar baseline). Covered by `tests/unit/gnn-conformance.test.ts`, which asserts that `2`, `False` and `None` all fail closed on both the repository-sketch and pinned-exemplar paths.
- Corrected sidecar documentation paths to `docs/INTEGRATION.md` and `docs/AGENTS.md`, relative to `.aii/`; manuscript provenance now records `sourceDirty` alongside HEAD, and extracted PDF text is checked for the same unresolved tokens/references as HTML.
- Replaced the monolithic validation command with `./run.sh`, one gate entry point whose arms (`types`, `lint`, `format`, `test:fast`, `test:full`, `docs`, `policy`, `build`, `gnn`, `manuscript`, `security`, `container`, `live`) each call a single npm or repository script. CI now runs each arm once instead of running the full gate twice and repeating the coverage run; the container and GNN jobs run the same scripts without installing Node dependencies.
- Split the ordinary test command into a fast unit selection (`npm run test:fast`) and the coverage-gated full run (`npm run test:coverage`); both exclude `tests/live`, so no default command reaches the network, and the coverage run writes machine-readable `coverage/jest-results.json` and `coverage/coverage-summary.json`.
- Moved the pinned GNN conformance check out of the workflow's inline Python into `scripts/gnn-conformance.py`, which validates the `gnn-importer-pin/v1` schema in `.github/gnn-pin.json` before installing the pinned revision; the container build and readiness probe moved to `scripts/container-check.sh`.
- Added `docs/development/gate.md`, the flat `docs/documentation-index.md`, and the generated `docs/_generated/gate-timings.md` with measured wall time per arm, test counts, and coverage; the pre-change measurements are recorded in `docs/_generated/gate-baseline.json`.
- Hardened the HTTP request surface: explicit header/request/keep-alive timeouts, a cap on concurrent in-flight requests (`503 SERVER_BUSY`), a per-client authentication-failure throttle (`429 AUTH_RATE_LIMITED`), and constant-time bearer-token comparison.
- Remediated a high-severity transitive `brace-expansion` dependency advisory in build/lint tooling (`npm audit fix`); `npm audit --audit-level=high` is clean.
- Wired the 90% line / 80% branch coverage threshold into the ordinary `npm run validate` gate and closed earlier branch-coverage gaps with real regression tests (coordinator restart guard, priority inheritance, task-load integrity, file-state updates, review-scoring and data-record branches, provider usage passthrough, lock-owner parsing, event-delivery resilience).
- Added authenticated versioned HTTP task endpoints, request limits, expanded health signals, injectable OpenAI transport tests, and coverage gates.
- Added idempotent/dependency-aware tasks, deadlines, retry backoff, query filters, provider budgets/rate limits/circuit breaking, per-task usage attribution, versioned agent loading, modular built-ins, and a provenance-safe unit corpus adapter.
- Task records now preserve the requested agent identity separately from the scheduler-assigned agent identity so idempotent replays remain stable after execution.
- Added bounded workflow depth/breadth, priority inheritance, parent-success gates, durable retry usage accumulation, in-flight provider budget reservations, external agent digest trust, per-file corpus integrity diffs, and a generated OpenAPI contract.
- Added evidence-gated architecture decision records for indexed storage and multi-process/distributed deployment; no scalability or exactly-once claims are added.
- Added reviewed corpus integrity manifests, contract/documentation validation, and failure-clean manuscript output handling.
- Added an active-only roadmap; generated artifacts and live provider checks remain outside ordinary validation.

## 2.0.0

- Rebuilt the runtime around typed executable agents, explicit providers, durable state, and lifecycle-safe coordination.
- Added local contract execution and explicit live OpenAI validation.
- Replaced generated repository artifacts and stale verification material with source-based checks.
