# Film, whole and complete: the launch checklist (Project OS slice 0)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

Owner, 2026-12-05: "the suite needs to support much more than just film, but film must be whole and complete in every sense for us to go live." This is that sentence as a list: what a feature or short film needs from idea to delivery, phase by phase, each line marked against `main` with where it lives. **Built** = a working tool with tests. **Partial** = it works but a named piece a real production would hit is missing. **Missing** = not in the suite. **Owner** = waits on a decision, account or device.

Checked from the code and the docs on `main` (2026-12-05), not by a producer using it. The practitioner run (a real producer or 1st AD working a project through it, BACKLOG 3.51) is line 0 and the honest gate on top of this list.

## 0. The proof
| Line | Status | Where / what is left |
|---|---|---|
| A practitioner runs one short film end to end in the suite | **Missing** | Never done (3.51). The launch waits on it. |
| A browser spec walks the whole path on one seeded project | **Partial** | Specs exist per tool (`e2e/`); no single idea-to-delivery journey |
| Phone passes on the core surfaces at 393×852 and 852×393 | **Partial** | 3.41: specs per surface and a real iPhone pass |

## 1. Development
| Line | Status | Where / what is left |
|---|---|---|
| Logline, treatment, outline, beats, structure templates | Built | Story tab, `StoryView`, story interview (3.25), templates (3.26) |
| Screenplay: industry format, revisions, locked pages, A/B scenes | **Partial** | Editor, revisions, locked scene numbers slice 1; left: `scenes.scene_number` text column, OMITTED, A/B pages (4.9) |
| Import/export FDX, Fountain, PDF, Highland | Built | Celtx and Movie Magic Screenwriter wait on real files |
| Co-writing live, offline, compare, branches, merge | Built | Two-browser live check on a preview (3.33) |
| Character bible, arcs, relationships, look-boards | Built | 4.8 |
| Mood boards and references | Built | 4.5 |
| Table read | Built (browser voices) | AI voices wait on a service (4.14) |
| Pitch deck, concept sign-off | Built | Pitch tab, review versions |
| Financing | Built (2026-12-06) | Owner-only list on the project page: investor, grant or deferral, amount, due date, status, secured total |

## 2. Pre-production
| Line | Status | Where / what is left |
|---|---|---|
| Script breakdown with categories, eighths, suggestions | Built | Breakdown; AI first pass is a cost call (parity gap 5) |
| Stripboard, auto-schedule, day out of days, versions, move a day | Built | Crew with `schedule.write` saving versions (4.10); #988 move a day |
| Budget: lines, fringes, per diems, rates × days, currency, tax, approval | Built | Union rate tables need a producer; Movie Magic budget file has no public spec |
| Cash flow | Built (2026-12-06) | By week and by shoot day (Money › Cash flow) |
| Casting: candidates, auditions, audition day, sides, compare, decisions | Built | Candidates' own photos when applying (4.15) |
| Crew hiring: jobs board, invites, roles, rights | Built | Crew saving in department tools (**owner call**, 3.38) |
| Locations: scouting, permits, daylight, distances | Built | Map view needs Google keys (**owner**) |
| Shot list, storyboards, shot designer | Built (2026-12-06) | Arrows drawn on a frame and tags per shot (`shots.frame_arrows`, `shots.frame_tags`; parity gap 6) |
| Department prep: props, costume, makeup, VFX, gear, transport, catering, safety, risk | Built | **Only the owner saves in these views** (owner call) |
| Paperwork: contracts, releases, permits, signatures | Built | — |
| Rehearsals | Built | — |
| Insurance | Built (2026-12-06) | Claims, plus policies on the project page with an expiry warning |

## 3. Production
| Line | Status | Where / what is left |
|---|---|---|
| Call sheets: issue, acknowledge, changes, weather, safety, sides | Built | Hospital lookup and SMS (**owner**: keys and cost) |
| On set: the day, coverage, wraps, script supervisor, continuity | Built | — |
| Camera, sound reports, media offload and backup | Built | Backup is a hand tick in the Guide (One Path slice 4) |
| Daily production report | Built | — |
| Hours and timesheets | Built | — |
| Works offline on set | **Partial** | On set works offline; other Studio views go empty (4.13) |
| The day's path: what to do now on a shoot day | Built (2026-12-06) | On set shows the next step of the day from the data: sheet sent, your call read, crew call, first roll, scenes wrapped, wrap, cards backed up, your hours (`lib/studio/day-path.ts`). Card offloads carry a date (2026-12-06); the backup step counts the cards dated the shoot day, and says how many older undated entries cannot count |

## 4. Post-production
| Line | Status | Where / what is left |
|---|---|---|
| Cuts, notes, review, picture lock | Built | Post tab, `CutPlayer`, review |
| Editorial handoff, spotting, cues, VFX tracking | Built | — |
| Paper edit and transcripts | Built | — |
| Sound and colour passes as one finishing path | Built (2026-12-06) | `lib/os/finish.ts`; Colour (looks per scene, LUT, approval) and Titles and credits (the roll, from the crew list, copied as text) are tools in Post (`lib/os/finish-tools.ts`, `project_items` kinds `look` and `credit`); a master's header is read by "Check codec, frame rate and loudness" (`lib/media/probe.ts`, `matroska.ts`, `mxf.ts`, `loudness.ts`, `lib/os/master-spec.ts`): MP4, MOV, MKV, WebM and MXF (its header partition's descriptors, 2026-12-12), loudness and true peak, against the project's own frame rate, frame, sound mix and release from About this project (2026-12-12; the `frame_rate` question is migration `20261212100000`). Left: loudness over 300 MB and for an MXF's sound (browsers cannot decode it) |
| Music clearance | Built | Cue sheet and licence tracker per cue (`lib/studio/cues.ts`) |

## 5. Delivery and release
| Line | Status | Where / what is left |
|---|---|---|
| Deliverables: master, stems, subtitles, captions, cue sheet, trailer, key art, press kit, screener | Built (2026-12-06) | Finishing-path steps; the attached library file is checked against a spec (size, orientation, length, kind, .srt) and says what is off |
| Distribution and sales | Built (2026-12-06) | Distributor or sales-agent list on the project page: status, answer-by date; a signed deal carries its delivery schedule (item, due date, delivered tick, "2 of 5 delivered · next in 4 days") |
| Festival plan and submissions | Built (2026-12-07) | The project page tracks each festival: deadline with a days-left countdown, fee, status (2026-12-06). Each also keeps a submission link, and the fee total can become a "Festival fees" budget line (2026-12-06). Each submission also keeps a note (owner edits it, crew read it, 2026-12-07) |
| Share, screeners, case study, portfolio, credits | Built | — |

## 6. Around the work
| Line | Status | Where / what is left |
|---|---|---|
| Notifications that know the project | **Partial** | 3.53: timing per person, digest, email |
| Email to people outside the suite | **Owner** | Domain and Resend (3.15) |
| Moderation for strangers | **Partial** | Reports and queue built; hiding reported media (3.14) |
| Undo where things can be lost | Built | 3.60 |
| Print and export for every tool | Built | 3.45 |

## What this says

Film is close on the making (development, pre-production, production, post) and thin on the ends: **financing, insurance, music licences, deliverable specs, festival submissions and distribution** are tracked by a guide step or a free list, not a tool. Those, the crew-saving call, offline Studio views, the shoot-day path, the phone passes and a practitioner run are the launch list. Each line here becomes a row in the Project OS's rules once slice 2 exists, so the suite itself can say what is left.
