# 2026-12-12 — The merge queue

**Why:** on Dec 12 a dozen threads merged into `main` at once. The ruleset needs a PR up to date with `main`,
so every merge sent every other green PR back for a refresh push (one PR was refreshed thirteen times), each
push a CI run and a preview build towards the 100-a-day cap. The owner said yes to GitHub's merge queue.

**What:**
- `ci.yml`, `gate.yml` and `pr-title.yml` run on `merge_group`, so the four required checks report on the
  queue's temporary branch. `ci.yml`'s `changes` job diffs against the queue's base with the PR's filters
  (no browser journeys). `gate` and `conventional` judged the PR before it entered the queue, so in the
  queue they only report success. `gate`'s concurrency group falls back to the ref (it was `gate-` for
  every non-PR run, which would have cancelled one queue run with the next).
- `scripts/vercel-ignore.sh` skips `gh-readonly-queue/*` branches (no preview build per queue entry), with a test.
- Then, after this merges: the `merge_queue` rule on the `main-2` ruleset (squash, all green), and strict
  up-to-date off, since the queue tests each PR on top of the ones ahead of it.

**How a PR lands now:** green PR → add it to the queue (the GitHub button, or auto-merge, which queues it).
No refresh pushes to chase `main`.

**Not verified:** the first real queue run (it needs this merged and the rule on).
