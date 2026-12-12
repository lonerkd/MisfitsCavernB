# 2026-12-12 — Wrong numbers and labels found testing as the owner

A walk through the live suite as the owner found four places where the suite
said something untrue. Fixed in the code, not in anyone's data.

## Shipped
- **Home › Your role:** a project someone else runs under the same name as
  one of yours (a second account's copy, a collaborator's duplicate) read as
  your own ("you can't edit the budget"). The card now says who runs each
  project and, for a same-named copy, that it is not your own; those copies
  are listed last (`lib/today/roles.ts`, `getUsernames`).
- **Studio phase bar and badges:** the delivery milestone "Share it" counted a
  project opened by link at any stage, so a film in pre-production showed
  Delivery part done and "Out in the world" earned. It now counts only once the
  project has reached delivery. A milestone that does not apply (a festival the
  brief does not aim at) reads as done in the counts but no longer earns the
  "Out in the world" badge (`lib/os/rules/milestones.ts`, `lib/os/finish.ts`).
- **Story map:** a speaker listed once per scene, however the cue is extended
  (`MAYA` and `MAYA (CONT'D)` are one), through `cueName`/`nameKey`
  (`lib/scriptos/sceneviews.ts`).
- **The reader:** a short list of stage words (`STAGE_WORDS`: DARKNESS,
  SILENCE, BLACK, MONTAGE, TITLE CARD and the like) is never a speaker by the
  caps-over-prose rule, nor because the previous draft read it as one. A
  person who casts it, or a cue with an extension like `(V.O.)`, still makes it
  a speaker. The tests that used DARKNESS as the example of a doubtful cue now
  use an invented name; the mechanism they test is unchanged.

- **Schedule header:** a board where every scene still sits on day 1 (the
  board's holding state until someone schedules, by design) said "40 scenes ·
  1 shoot days"; it now says "not split into days yet" (`scheduleSummary`).

## Left
- The same wording where else a one-day board reads as a real day 1 (call
  sheets, Your day's look list, the Breakdown sheet): backlog 3.65.
- Rooms of one place (`HOUSE - KITCHEN`, `HOUSE - BEDROOM`) are separate
  places: whether a location holds sets is an owner call.
