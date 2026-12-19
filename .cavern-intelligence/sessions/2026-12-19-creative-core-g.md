# 2026-12-19: structures for every form, and "Stuck?" on any card (3.80, stream G)

**Owner asks:** the Cavern as "the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind"; "let's get started building the whole of it asap". This is workstream G of [plans/2026-12-19-creative-core.md](../plans/2026-12-19-creative-core.md): the hard creative parts.

## Built

- **Forms** (`lib/story/forms.ts`): a project's format name reads as one of twelve forms (film, series, documentary, music, book, game, podcast, YouTube, blog, design, advertising, other), with the words each uses for a part ("scene", "section", "chapter", "level"). Matched by name, so stream C's new rows (Music, Book, Design, and names like Album, EP, Novel, Comic, Illustration) read right whatever C calls them; an unknown format reads as `other`.
- **Structures per form** (`lib/story/structures.ts`): 26 new structures beside film's six. Song forms (verse–chorus, verse/pre-chorus/chorus, AABA, 12-bar blues, record sequence), chapter arcs (scene and sequel, kishōtenketsu, nonfiction argument, comic issue), level flow (teach/test/twist, pacing curve, quest), episode formats (teaser and four acts, cold open with A/B/C, interview episode, hook/retain/pay off, tutorial), writing (inverted pyramid, problem and solution), design (double diamond, brand system), advertising (AIDA, problem/agitate/solve) and a question-led documentary. Every beat has a question the form asks at that point (`lib/story/asks.ts`, kept apart so the editor does not ship it). `structuresFor(form)` orders each form's list (its own first, None last) and keeps a structure chosen before even when the form would not offer it; `defaultStructure(form)` is three-act for film, as before. Ids are what `story_interviews.structure_id` stores; no migration.
- **The interview per form** (`lib/story/interview-forms.ts` `interviewQuestions`; the editor now loads the interview on a tap, which keeps `/editor` under its 607 kB budget): seven questions in each form's own words (a song is asked for its hook, a game for its core verb, a design for its brief), under the same seven answer keys, so stored answers never depend on the wording. Film's questions are unchanged. The skeleton is written in the script's reading format: a screenplay still gets `INT. TBD - DAY` headings; an article or treatment `#` headings; podcast, video and game scripts forced headings (`writesPlaces`, `skeletonFountain(…, format)`).
- **First run**: an empty script in a Music, Book or Video Game project is offered its interview too ("New song?"), besides a feature or short as before; a music video, commercial or Notes project is not.
- **"Stuck?"** (`lib/craft/unstuck.ts`, `components/craft/UnstuckPanel.tsx` and `UnstuckHelp.tsx`): a button on every item card (scene, character, place, day, media, any open-kind item). Deterministic, no model (decision 6): a constraint (by kind, then form, then general), up to three references (one linked to it, one Library piece reached through a neighbour or else any, one sibling of its kind; never itself), the question the form asks at that point (a scene: the beat of the project's structure it sits nearest; anything else: its kind's question for how far along its status says it is), and the Path's next step as something to do instead, with a Go link. "Another" moves the constraint, references and step on by one. The help loads only when pressed. The panel takes plain props (entity, entities, links), so stream D's shared card can mount it too.

## Wiring outside G's files (one line each, coordinator told)

`components/film/EntityCard.tsx` mounts the panel in stream D's row of card actions, beside Branch from here (D's canvas card, `components/boards/ThingCard.tsx`, has an `actions` slot for it too; not mounted there yet, since the open help needs more room than a card on the canvas has); `components/editor/EditorCenterViews.tsx` passes the form to the Outline's picker; `app/(suite)/editor/page.tsx` passes the project type to `useStoryChoice`, the reading format to the skeleton, and the skeleton's own fill-in hint to the toast.

## Review (RULES 11, a Large change)

The `code-review` skill on the diff found two real problems and three small ones, all fixed here: a song, book or game whose format has no reader of its own reads as a screenplay, so its skeleton got `INT. TBD - DAY` places (now `writesPlaces(format, form)`: only film, series, documentary and unknown forms get places; the rest get forced headings and the toast names their own unit); a title starting with dots made no heading (stripped, with the beat name as a fallback); "Stuck?" placed a scene by its number, not its order in the script (now by `ordinal`). Left as it was, and older than this PR: the Outline shows None for a project that never chose a structure while the interview lays the story over the form's first one.

## Verified

`npm run typecheck`, `npm run lint` (no new errors), the unit tests (film's structure list and every word of its 54 beats pinned against `main`; every form's list; each form's seven questions; skeletons read back by the parser in prose, treatment, podcast, video and game formats; "Stuck?" references, beat questions, status points and rotation; the panel reads nothing until pressed and says so when the Path cannot be read), `npm run test` (the full suite once, then the touched files after the size split), `npm run build`, `npm run budget` (every page within its line).

**Not checked on screen:** the preview opened in the owner's Chrome at the sign-in page; the Studio and editor need a real account signed in there, which is the owner's to do (a cloud browser fails Vercel's checkpoint, `tools-and-access.md` §10). C's packs had not merged, so a real Music or Book project was not opened; C's kind names (track, chapter…) are guessed in `unstuck.ts`'s kind questions and fall back to the form's question when they differ.

## Budget

`/editor` 612 to 617 kB (`performance-budget.json`, with its reason): measured 615.9 on the newest main plus this PR; the Outline's picker listing every form's structures is about 4 kB. This PR keeps the beats' questions and the other forms' interview words out of the editor's first load, and the interview loads on a tap.

## Next

When C's PR lands: check its format and kind names against `BY_NAME` in `lib/story/forms.ts` and `KIND_QUESTIONS` in `lib/craft/unstuck.ts`, and its lyrics reader against `skeletonFountain` (a lyrics script gets forced headings today).
