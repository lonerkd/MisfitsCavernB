# 2026-12-07 — self-tape follow-ups (casting 4.15)

No migration. Built: `TapePlayer` (a stored Library video plays in a native player, a YouTube / Vimeo / Drive link in its embed,
any other link as a link out) used by the shortlist and, new, by the **compare view** (each column shows that candidate's tapes);
the **new-tape count** on the Cast tool's header (`countNewTapes`, tapes with status `new`); a performer's own list at `/cast`
(`listMyTapes`, `withdrawMyTape`: the table's own-row read and delete; withdraw only while the team has not looked; the UI said so, the database enforces it since `20261212000100`) and a link to it
from `/cast/[token]`. The shortlist's tape link text is now "Tape: …" (spec updated).
Verified: typecheck, eslint, vitest for CandidateCompare / CastingBoard. Not looked at in a browser or run as a spec (no local stack in the cloud container).
Left: a performer's upload (needs a storage rule), a link per candidate, project title on a performer's list (an outsider cannot read it; would need a definer function).
