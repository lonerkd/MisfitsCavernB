# 2027-01-02 — The drafts page's review findings (3.88 slice 17)

PR 2008 merged on its own green checks before the review that its high risk rating asks for (RULES 11) had landed, so
the findings ride in this follow-up. What the `code-review` skill found and this fixes:

- **Edit on a row-scoped change** (a Library item, a board, a board card) opened with the held-back values blank and
  would have saved nulls: Edit is hidden for those rows; Remove still works.
- **Editing a conflicted change** kept the old read, so the next Apply conflicted again: the row's version is read
  again (`versions`) and its current values become the base.
- **Your own draft waiting for review** had no Delete: owners (and owners of an agent's draft) can delete open and
  waiting drafts.
- **The list read closed sandboxes too**, so a busy project's spent quick changes could push open drafts off it: it now
  reads `state=open` and `state=in_review` only, and a `quick` sandbox no longer counts as a draft for the first-run words.
- Smaller: the Add-a-change picker no longer refetches on every render; bad JSON in the fields editor now says so and
  keeps the editor open; a too-long list gets its own words; the registry route checks an agent's scopes with
  `agent_can` (the same check a stage makes, so a grant whose owner lost the role is not listed); the sent call sheet
  warning also shows on the Drafts page before Apply now.

**Left:** paging the things picker past 200; the review list's load race when a section collapses mid-read.

Verified: `npx tsc --noEmit` clean; eslint clean; `npx vitest run` 7780 passed; drafts component and helper tests 27;
integration `sandbox-registry` 18 on the local stack. Not verified: a browser look (owner's ruling of 2027-01-01).
