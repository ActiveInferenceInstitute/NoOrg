# Validation gate

`./run.sh` is the single gate entry point. Every arm is declared once in
`scripts/gate.ts`, and each arm calls an npm script from `package.json` or a
repository script, so a local run and a CI job execute the same command.
`./run.sh --list` prints the authoritative arm table, including the commands
each arm runs.

[`config/release_gates.json`](../../config/release_gates.json) lets fleet tools
inspect arm names and invocation commands without running NoOrg. Generate it
from `scripts/gate.ts` with `npm run gate:manifest:write` after changing an arm.
The `policy` arm checks that the committed manifest matches the arm table.

```bash
./run.sh                  # default fast arm
./run.sh lint types       # any subset, in order
./run.sh all              # ordinary gate (the same set as npm run validate)
./run.sh --list
```

Install the locked dependencies with `npm run install:locked` on Node 22 or
24. The command checks which locked packages declare lifecycle hooks and
requires review when a hook's package or version changes. It runs `npm ci`
with dependency scripts disabled. The committed lock supplies Parcel Watcher
and esbuild's platform prebuilds. Add `-- --offline` after the command for a
warm npm cache.

The build and type check use the native TypeScript 7 compiler through the
`typescript-native` npm alias. Jest and ESLint still use the JavaScript API
from TypeScript 5.8. Use `npm run build` and `npm run type-check` so the
compiler version is explicit even when both packages provide a `tsc` binary.

Use the wrapper for all installs. A direct `npm ci` in the project also skips
dependency scripts through [`.npmrc`](../../.npmrc), but omits the inventory
check.

Normal setup leaves browser acquisition disabled by
[`.puppeteerrc.cjs`](../../.puppeteerrc.cjs). The manuscript workflow installs
the pinned Chrome headless shell explicitly before rendering.

### Dependency hooks

Review a new hook against its locked package bytes before changing
[`check-install-hooks.mjs`](../../scripts/check-install-hooks.mjs). The checker
matches the lock path and exact version for every flagged dependency, including
optional packages for other platforms. An unrecognized path, version change or
missing version stops the install. No dependency hook receives permission to run.

| Locked package | Behavior and reason for the policy |
| --- | --- |
| `@parcel/watcher@2.6.0` | The hook can run a local native build when explicitly configured. Use the optional platform binary. |
| `esbuild@0.28.1` | The hook can fetch a binary if the optional package is absent. Keep optional packages enabled so the CLI can load the locked binary. |
| `fsevents@2.3.3` | The lock flags this macOS-only package. Its archive already ships the native module and declares no install command. |
| `puppeteer@25.16.0` | Installation can download a browser into the user cache. The manuscript job runs `npx puppeteer browsers install chrome-headless-shell` separately. |

## Arms

| Arm | What it proves |
| --- | --- |
| `types` | `tsc` type-checks source, tests, and scripts. |
| `lint` | ESLint over `src/`, `tests/`, and `scripts/`. |
| `format` | Prettier formatting check for the same trees. |
| `test:fast` | `tests/unit` only: the fastest test selection. |
| `test:offline` | Both offline suites without coverage instrumentation; preserves Node 22 compatibility coverage in CI. |
| `test:full` | Unit and integration suites with the enforced coverage thresholds (90% lines, 80% branches). |
| `docs` | Relative Markdown links and anchors across every Markdown file. |
| `policy` | Tracked-file policy, unit corpus, corpus manifest, OpenAPI contract, contract alignment, decision records, and release gate manifest. |
| `build` | `tsc` build into `dist/`. |
| `gnn` | Pinned GNN conformance (see below). |
| `manuscript` | Evidence, figures, hydration, validation, and the rendered manuscript check. |
| `security` | `npm audit --audit-level=high`. |
| `container` | Docker image build and `/ready` probe. |
| `live` | Live OpenAI provider suite; requires the `openai` profile and `OPENAI_API_KEY`. |

Two composite arms compose the above without restating a command:

- `fast` (the default, when no arm is named): `types`, `lint`, `format`,
  `test:fast`, `docs`.
- `all`: `types`, `lint`, `format`, `test:full`, `docs`, `policy`, `build`.
  This is what `npm run validate` runs.

`live`, `container`, `manuscript`, `security` and `gnn` are never part of `fast`
or `all`. The live suite needs a network and credentials, the container arm
needs a Docker daemon, the manuscript arm needs Pandoc, Pandoc-crossref,
XeLaTeX, `pdftotext`, and a headless browser, and the security and gnn arms
need the npm registry and GitHub respectively.

## Local evidence

Hosted GitHub Actions runs the always-on jobs in `.github/workflows/ci.yml` on
every push to `main` and pull request. The heavy `container` and
`manuscript-source` jobs live in `.github/workflows/heavy.yml` and run only when
a matching path changes on push or pull request, on the nightly schedule, or by
`workflow_dispatch`. A local run of the same arms provides evidence before you
push:

```bash
./run.sh all security gnn
```

Add `./run.sh manuscript` and `./run.sh container` when a change touches the
manuscript or the container and the host has their toolchains. Record which
arms ran in the pull request description.

## CI parity

`.github/workflows/ci.yml` runs the always-on arms on every push to `main` and
pull request, once each:

| Job | Key and display name | Arms |
| --- | --- | --- |
| Quality | `quality` — quality (node 24) | `lint types format docs policy build` |
| Tests | `test` — test (node 22) / test (node 24) | `test:offline` on Node 22, `test:full` on Node 24 |
| Security | `security` — security | `security` |
| GNN conformance | `gnn-conformance` — gnn conformance (pinned) | `gnn` |
| Live provider | `live-provider` — live provider | `live`, only on `workflow_dispatch` |

`.github/workflows/heavy.yml` runs the heavy arms, once each, on pushes to `main`
and pull requests that touch container files or scripts, manuscript sources
(`docs/manuscript/**`, `scripts/manuscript*.ts`, `units/**`), package manifests
and lockfile, or the workflow file, plus the nightly schedule and
`workflow_dispatch`:

| Job | Key and display name | Arms |
| --- | --- | --- |
| Container | `container` — container | `container`; runs `scripts/container-check.sh`, no Node install |
| Manuscript | `manuscript-source` — manuscript source | `manuscript`; installs pinned Pandoc, Pandoc-crossref, XeLaTeX, and a headless browser |

Each job installs dependencies once and runs only the arms it owns, so no arm
runs twice in one pipeline. Coverage is measured once, in the Node 24 test job.
The `container` and `gnn-conformance` jobs install no Node toolchain: they invoke
the exact scripts their arms wrap (`scripts/container-check.sh` and
`scripts/gnn-conformance.py`), so each command still exists once. The `quality`
job uploads `dist/`; the `manuscript-source` job uploads
`docs/manuscript/output/`.

## Measured arm times

`./run.sh report` runs every measured arm once on the current host and rewrites
[`_generated/gate-timings.md`](../_generated/gate-timings.md) with wall time per arm
and test/coverage evidence. Pre-change command measurements are recorded in
[`_generated/gate-baseline.json`](../_generated/gate-baseline.json).
The passes use a shared host and are not a controlled speedup benchmark.

## GNN conformance

`./run.sh gnn` runs [`scripts/gnn-conformance.py`](../../scripts/gnn-conformance.py),
which reads the pin in [`.github/gnn-pin.json`](../../.github/gnn-pin.json)
(schema `gnn-importer-pin/v1`, `ActiveInferenceInstitute/Generalized_Notation_Notation`
at tag `v6.0.0`, revision `fe5f9cc0d717e71e3855e0029843da4cc98ef3d4`), installs
that revision, and verifies the parser version. It parses, syntax-checks, and
type-checks every `*.gnn.md` sketch in the repository; when the repository has
none, it checks the pinned upstream exemplar instead and reports
`"source": "pinned-exemplar"`. The type check must return exactly `True`; the
printed `scope` and `result` say what was checked (`repository sketches` with
`repository-content-passed`, or `pinned GNN exemplar baseline` with
`pinned-exemplar-baseline-passed`). See [`.github/GNN.md`](../../.github/GNN.md).

The pinned parser declares its own supported Python range; CI uses Python 3.12.
The arm needs a supported `python3` plus the parser's runtime dependencies
(`defusedxml`, `psutil`, `pyyaml`).
