# 2026-12-23: a test for what keeps fork pull requests harmless

`lib/ci/fork-safety.test.ts` pins the workflow properties: no secret in a `pull_request` workflow, the one `pull_request_target` workflow never checks out the pull request, no `workflow_run`, GitHub-hosted runners only.

Local CodeQL (default suites, 2.27.7) on main `6f92991`: `actions` 0; JavaScript/TypeScript the same three results as BACKLOG 3.84. Owner-side settings are reported to the owner directly (public repository).

**Verified:** `vitest run lib/ci`; the guard failed with a secret added to `gate.yml`. No screen changed.
