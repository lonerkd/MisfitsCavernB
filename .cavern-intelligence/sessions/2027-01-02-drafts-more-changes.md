# 2027-01-02 — More ways to add a change from the Drafts page (3.88 slice 17, part two)

**What shipped.** Add a change on a draft now offers four more changes, each only where the sandbox registry lets the
caller write that table (`components/drafts/AddChange.tsx`):
- **Add a shoot day:** its date; it takes the number after the project's last day.
- **Move a shoot day's date:** pick the day, set the new date; staged on the day's own read, so a later edit clashes
  visibly. A day with a sent call sheet already gets the warning on the draft and in the review list.
- **Add a breakdown element:** name, category (the project's own) and status.
- **Change an element's status:** Needed, Sourcing or Ready, on the element's own read.

`GET /api/v1/projects/{pid}/schedule/days` (`listScheduleDays`, scope `schedule.read`, up to 400) lists the days in
order for the picker, and the MCP tool `cavern_schedule_days` reads the same. No migration: shoot days and breakdown
elements were registered in slice 14.

**Decided.** A budget line is not offered. `budget_items` is on the registry's never list (`lib/api/registry-deny.ts`:
a sandbox never moves money), and `tests/integration/sandbox-registry.test.ts` fails if it is registered. Drafting
budget lines needs the owner's word to lift that rule first. A board card is left out while the board-access lane
(#2017) is open.

**Review** (RULES 11, risk rated high; the `code-review` skill at medium): three real findings fixed before merge. A
new element needs a category (the column is NOT NULL), so the recipe asks for one and says so when the project has none;
a second new day in the same draft takes the number after the first (the draft's staged days are counted); an element's
name stops at 120 characters, as its CHECK does. The picker says None yet for an empty list. Left as nits: on a project
with more breakdown elements than the read returns, the category list fails with them; a new day's number does not
follow its date (the schedule's renumbering decides that).

**Verified:** `npx tsc --noEmit`, eslint, the drafts component tests (the four recipes), `lib/api` and `lib/mcp` unit
tests, and `sandbox-registry` on the local stack (the days list for Jordan in order; Riley 404). Not verified: a browser
look at the new choices (owner's ruling of 2027-01-01).

**Left.** A board card recipe; the quick change on tool screens.
