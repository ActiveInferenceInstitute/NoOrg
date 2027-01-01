# Workflows

GitHub Actions workflows for NoOrg.

## ci.yml

The always-on pipeline described in [.github/AUTOMATION.md](../AUTOMATION.md):
quality, tests on the Node 22/24 matrix, dependency security, the pinned GNN
conformance baseline (see [`../GNN.md`](../GNN.md)), and a manually triggered
live-provider run.

## heavy.yml

The path-filtered, scheduled heavy pipeline: the container build with a
readiness probe and the manuscript source check. It runs on pushes to `main` and
pull requests that touch container files or scripts, manuscript sources,
package manifests and lockfile, or the workflow file, plus a nightly schedule and
`workflow_dispatch`.

Every job runs arms of `./run.sh`, declared once in `scripts/gate.ts`. Run
`./run.sh --list` locally to see the same arms, and
[`../../docs/development/gate.md`](../../docs/development/gate.md) for what each one proves.
