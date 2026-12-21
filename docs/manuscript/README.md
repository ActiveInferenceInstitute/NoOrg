# NoOrg manuscript

**[Daniel Ari Friedman](https://orcid.org/0000-0001-6232-9096)** · Active Inference Institute

This directory contains the reproducible source manuscript for the NoOrg runtime. It documents the executable TypeScript contracts, task semantics, provider boundary, persistence model, verification evidence, and claim limits.

The [publication metadata](config.yaml) separates the author from the affiliation. The [Pandoc filter](byline.lua) displays both on the title page and keeps the person alone in the HTML and PDF author fields.

## Chapters

- [`00_abstract.md`](00_abstract.md) — Abstract.
- [`01_introduction.md`](01_introduction.md) — Introduction.
- [`02_system_model.md`](02_system_model.md) — System model.
- [`03_architecture.md`](03_architecture.md) — Architecture.
- [`04_execution_semantics.md`](04_execution_semantics.md) — Execution semantics.
- [`05_evaluation.md`](05_evaluation.md) — Evaluation.
- [`06_reproducibility.md`](06_reproducibility.md) — Reproducibility.
- [`07_scope_and_related_work.md`](07_scope_and_related_work.md) — Scope and related work.
- [`08_appendix_contracts.md`](08_appendix_contracts.md) — Appendix: contracts.
- [`09_claims_and_evidence.md`](09_claims_and_evidence.md) — Claims and evidence.
- [`98_glossary.md`](98_glossary.md) — Glossary.
- [`99_references.md`](99_references.md) — References.

Supporting sources: [`preamble.md`](preamble.md) (rendering preamble), [`config.yaml`](config.yaml) and [`references.bib`](references.bib) (render metadata), [`SYNTAX.md`](SYNTAX.md) (Markdown and Pandoc-crossref conventions), and [`AGENTS.md`](AGENTS.md) (manuscript guidance).

## Source and generated layers

- Numbered Markdown files are the canonical source.
- `config.yaml`, `preamble.md`, and `references.bib` define rendering metadata.
- `figures/*.mmd` are figure sources.
- `scripts/manuscript.ts` collects runtime evidence, renders figures, hydrates tokens, validates the source, renders HTML/PDF, and writes checksums.
- Generated files are written to `docs/manuscript/output/` and ignored by Git.

## Variables

Prose never carries a hand-maintained measurement. `scripts/manuscript.ts evidence`
writes `docs/manuscript/output/evidence/runtime.json`. The `hydrate` command
substitutes the declared tokens and writes the expanded sources to
`docs/manuscript/output/manuscript/`. The `validate` command rejects unresolved
or unknown tokens.
It also rejects staged chapters, metadata and bibliography that no longer
match the source and the current runtime evidence.
The declared tokens are `RELEASE_DATE`, `EVIDENCE_TEST_COUNT`,
`EVIDENCE_UNIT_FILES`, `EVIDENCE_LINK_COUNT`, `EVIDENCE_COMPLETED_STATUS`,
`EVIDENCE_TOTAL_TOKENS`, `EVIDENCE_COST_USD`, `EVIDENCE_STATE_REVISION`, and
`EVIDENCE_EVENT_DELIVERIES`. The generator maps evidence fields to these tokens
and the validator checks the same token list. `config.yaml` consumes
`RELEASE_DATE` as its `date`.

The [chapter registry](../../scripts/manuscript-checks.ts) pairs the architecture
and execution chapters with their [dependency graph](figures/architecture.mmd)
and [lifecycle diagram](figures/lifecycle.mmd). The [renderer](../../scripts/manuscript.ts)
also produces the provider, persistence and verification diagrams.

`./run.sh docs` checks public links against Git and requires all Mermaid sources
and both PNG exports in `art/` to be tracked. Only registered chapter images can
refer to generated PNGs. `./run.sh manuscript` checks image paths and figure
labels before and after hydration. It checks each image in the rendered HTML,
including the cover and graphical abstract. In a temporary copy, it moves each
image out of place, requires the check to name the missing file, then restores
it and checks again.

## Toolchain

`manuscript:check` needs Pandoc, Pandoc-crossref, XeLaTeX, `pdftotext`, the
Mermaid CLI from the dev dependencies, and a headless browser. CI pins Pandoc
3.9 and Pandoc-crossref v0.3.24 and installs `poppler-utils` and `texlive-xetex`.
The check runs `npm test` to capture test counts as evidence, so it also needs
the installed Node dependencies.

## Commands

Run these commands from the repository root.

```bash
./run.sh manuscript       # the whole check, the same arm CI runs
npm run manuscript:evidence
npm run manuscript:figures
npm run manuscript:hydrate
npm run manuscript:validate
npm run manuscript:render
npm run manuscript:check
```

The rendered files are `docs/manuscript/output/noorg-manuscript.html` and
`docs/manuscript/output/noorg-manuscript.pdf`.

The local provider is selected explicitly for ordinary validation. A live provider run requires `NOORG_LLM_PROVIDER=openai` and `OPENAI_API_KEY`.

## Cover and graphical abstract

A queued task can start or be cancelled. A running task can complete, retry, fail or be cancelled. The [cover drawing](art/cover.svg) appears on physical page 1.

A registered agent needs capacity and a matching capability set. See the [graphical abstract](art/graphical-abstract.svg) on page 2.

The editable SVG drawings contain titles and text descriptions. The renderer
reads their checked-in PNG exports. After editing a drawing, reproduce both
exports from the repository root using librsvg and Arial.

```sh
for figure in cover graphical-abstract; do
  rsvg-convert -z 2 -o "docs/manuscript/art/$figure.png" "docs/manuscript/art/$figure.svg"
done
```
