# The owner's lane prompt format

Source: the lane prompts Peter pastes into cloud and PC sessions (seen 2026-12-25 in the "Cavern Intelligence project inventory" session and the backlog burn-down order). Saved so a coordinator can write a lane prompt the same way. Status: a working format, not a rule (`RULES.md` is the rules).

Fields, in order: **Objective**, **Context** (source pointers, which other lanes own what), **Invariants+non-goals**, **Design constraints**, **Work plan with gates** (numbered, ending with "queue the next slice before finishing"), **Acceptance checklist**, **Verification plan**, **Failure modes**, **Decision authority**, **Output contract**.

## The inventory prompt (never completed; the session hit its weekly limit before answering)

Objective: a read-only project consolidation inventory mapping active slices, owners, branches and open PRs. Evidence from repo files and PR metadata only, inference marked apart, slices deduplicated by file and branch. Plan: read BACKLOG and STATE and list open PRs and branches; map slice to owner lane, branch, PR, state and next gate; flag overlaps, orphans and stale entries; end with the single next unowned beta-critical slice. Acceptance: every open PR accounted for, every active slice owned or marked orphaned, overlaps named with evidence, no files changed. Output: at most 60 lines, a table of {slice, owner, branch, pr, state, next_gate, evidence} plus {overlaps, orphans, next_recommended}. Decision authority: read-only; stop before any edit, comment, merge or migration.

Fresh versions of this inventory are cheap: `gh api repos/lonerkd/MisfitsCavernB/pulls?state=open` plus `git for-each-ref refs/remotes/origin/claude`.
