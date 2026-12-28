# 2026-12-28: `claude-review.yml` drops its `pull_request_target` trigger (3.84)

Peter said yes to the recommendation (2026-12-27): GitHub has blocked `pull_request_target` by default on public repositories since 2026-12-02, so every run of that trigger ended in `startup_failure`. The workflow keeps `issue_comment`, which is what sets `claude-review` when a review comment is posted. The `if` no longer names the dropped event; `lib/ci/fork-safety.test.ts` now expects no workflow to use `pull_request_target`. The §1 owner bullet is removed from `backlog-detail.md`.

`claude-review` is still not a required check, so nothing changes for a merge.
