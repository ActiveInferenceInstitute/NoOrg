# Reproducibility {#sec:reproducibility}

The supported baseline is Node.js 22 or newer with dependencies pinned in the lockfile. Run `npm run install:locked` to check the dependency hook inventory and install the exact versions with lifecycle scripts disabled. The manuscript workflow installs Chrome headless shell separately with `npx puppeteer browsers install chrome-headless-shell`. The manuscript pipeline then performs six explicit stages.

1. `manuscript:evidence` executes the real local runtime path and writes JSON evidence.
2. `manuscript:figures` converts tracked Mermaid sources into generated images.
3. `manuscript:hydrate` resolves all declared manuscript variables into a generated source tree.
4. `manuscript:validate` checks labels, citations, figure assets, tokens, and cross-reference syntax.
5. `manuscript:render` invokes Pandoc, Pandoc-crossref, citeproc, and XeLaTeX when available.
6. `manuscript:check` runs the full sequence, inspects rendered text, and writes checksums and provenance.

The generated tree is intentionally outside source control. CI uploads `docs/manuscript/output/` as a release artifact, while the source manuscript, evidence collector, figure sources, configuration, and validators remain reviewable. This boundary prevents machine-specific output from becoming a second source of truth.

The local provider is deterministic and has no token or monetary usage. OpenAI execution is separately gated by explicit provider selection and a credential. Its structured response parser, timeout, retry limit, backoff, model, base URL, cost rates, budget, rate limit, and circuit settings are configuration inputs. The unit corpus is checked against a reviewed manifest before its counts enter evidence. Secrets are never written to evidence or logs.
