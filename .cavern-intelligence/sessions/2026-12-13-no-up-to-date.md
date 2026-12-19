# 2026-12-13 — main no longer needs a branch up to date; the merge queue waits

**What:** #1167 added `merge_group` triggers for GitHub's merge queue, but the queue option is not
offered here: GitHub has it only for repositories owned by an organization, and
`lonerkd/MisfitsCavernB` belongs to a personal account. The owner chose instead (2026-12-13; switched off 2026-12-19) to turn off
"Require branches to be up to date before merging" in the `main-2` ruleset (a setting only the owner
can change; the cloud proxy refuses ruleset writes). This PR corrects `STATE.md` and
`tools-and-access.md`, which said to use the queue.

**Why:** with strict up-to-date on, every merge put the other open PRs behind, and each needed a
refresh push (a CI run and, for app changes, a Vercel deploy) to catch up. Without it a green PR
merges as is. The cost: two PRs that each passed can break `main` together; `main`'s CI run on the
merge commit shows it, and the fix comes next.

**Kept:** the `merge_group` triggers and the `gh-readonly-queue/*` Vercel skip from #1167: they do
nothing until the repo moves to an organization (a choice for launch), and then the queue only needs
switching on.

**Verified:** docs only (`npm run sync-intel -- --check` and the state checks, below). Not verified:
the ruleset change itself, which the owner makes in GitHub.
