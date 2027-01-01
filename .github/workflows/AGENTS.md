# Agent guide — `.github/workflows/`

Read [`.github/AGENTS.md`](../AGENTS.md), [`.github/AUTOMATION.md`](../AUTOMATION.md), and
[`docs/development/gate.md`](../../docs/development/gate.md) first.

## Rules

- Every job runs `./run.sh` arms; the arms are declared once in
  `scripts/gate.ts` and call the npm scripts in `package.json`. Do not add a
  command to a workflow that an arm does not already define.
- One job per concern, one `npm ci` per job. Do not repeat an arm in two jobs.
- Keep `quality`, `test`, `security`, and `gnn-conformance` in `ci.yml` on every
  push and pull request. Keep `container` and `manuscript-source` in `heavy.yml`
  with their `paths:` filters, nightly `schedule`, and `workflow_dispatch` so
  TeX, Chromium, and the 120-minute lanes stay off ordinary pull requests.
- Keep the live-provider job on `workflow_dispatch`; it needs the
  `OPENAI_API_KEY` secret and must never run in the default path.
- Keep the GNN job key `gnn-conformance` and its display name
  `gnn conformance (pinned)`; the pin lives in `.github/gnn-pin.json` and the
  check runs through `scripts/gnn-conformance.py`.
- Pin every action to a full commit SHA with a version comment.
- Never add a secret to a workflow file; reference repository secrets only.

## Verify

GitHub Actions itself does not run on this workstation; reproduce a job by
running the same arms in order, for example
`./run.sh lint types format docs policy build` for the quality job, and
`./run.sh container` or `./run.sh manuscript` for the heavy jobs.
`npm run release:check` covers the publication gate.
