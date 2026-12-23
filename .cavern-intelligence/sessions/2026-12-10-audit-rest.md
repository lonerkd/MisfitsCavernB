# 2026-12-10 — audit rest: the cheap half fixed, the rest filed (3.65)

**records-links was never a render loop.** The Dec 6 note already found it: since #992 crew save only in their
own department's tools, and `useSettingsList` treated "permission still loading" as yes, so the Costumes Add
form rendered and then detached when the answer landed. The spec routed around it by phase (#1039); the
wardrobe sign-in (#1045) fixed the spec's user, not the detach. Now unknown is its own state: no form and no
guessed read-only reason until the answer lands (a failed question still counts as yes; the database refuses).
The spec's pre-production accommodation is removed — Costumes tests run in production again. island-call's
200 s (#1062) is a timing budget, unrelated; left, filed in 3.65.

Also fixed, each with a unit test: stripboard strips/aria/print/one-liner show the held scene number
(`sceneLabel`, 12A not 13); casting shared reads are forgotten after attach/detach lands, not before, so a
mid-flight read is never served as fresh; guide progress is one shared store per project+person, so the Next
card, Guide panel and brain cannot diverge; offline saved copies get variant keys where two lists share a
table+scope (omitted scenes, line-pinned post notes); every sign-out path (nav, profile, settings-everywhere,
account deletion) forgets the saved copies; the festival-fee budget line zeroes duplicates and a zero total.

Filed in backlog 3.65 with evidence and exact next steps: hidden media's entity title + crew edit (#1058),
the dismissed-performer delete/resubmit bypass (#1065), tape requests keyed by character name, companion
approval satisfied by the main format's (#1020), table grants missing from the fingerprint, realtime DELETE
replica identity (`reading_line_overrides`), omitted scenes in role counts, stale session notes. The
migration items ride solo with fingerprint + persona tests; no Docker here, so none was merged unverified.
