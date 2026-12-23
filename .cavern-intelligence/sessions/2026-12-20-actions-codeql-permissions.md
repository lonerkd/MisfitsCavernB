# 2026-12-20: GitHub Actions CodeQL findings fixed (workflow permissions, one pinned action)

CodeQL's `actions` suite (security-and-quality, CodeQL bundle run locally on the 12 workflow files; the alerts API is not readable by an agent token) reported 10 findings:
- `actions/missing-workflow-permissions` ×9 in `ci.yml` (3 jobs), `gate.yml`, `mobile-audit.yml`, `pr-title.yml`, `production-drift.yml`, `sbom.yml`, `secret-scan.yml`: each now has a workflow-level `permissions: contents: read`. None of these jobs writes to the repository, issues or PRs (checked: no `git push`, `gh issue/pr`, comments; artifact upload needs no token scope).
- `actions/unpinned-tag` ×1 in `nightly-review.yml`: `anthropics/claude-code-action@v1` is pinned to commit `bbf0250c9672175517039bce8e01e0ec1dfc7b23` (what the `v1` tag dereferenced to on 2026-12-20, read with `git ls-remote`). Bumping it is now a deliberate edit.

No alert dismissed or suppressed. Verified: a local CodeQL `actions` run before (10 results) and after (0); every workflow parses as YAML. Not verified: that each workflow still passes on GitHub (the PR's own CI is the proof; `gate`, `pr-title` and `ci` run on it), and the nightly review's pinned action runs only on the next schedule. The JavaScript/TypeScript alerts are another session's.
