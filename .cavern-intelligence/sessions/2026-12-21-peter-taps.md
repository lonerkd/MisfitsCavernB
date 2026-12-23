# 2026-12-21: Peter's taps, step by step (Muse drives the browser; Peter taps or decides)

Prep done here; nothing dismissed, no secret changed, #1216 not touched. Routes marked (check) are my reading of the app, not clicked.
Format: **What** · **Open** · **Clicks** · **You should see** · **Your one tap** · **Muse next**.

## 1. Editor on iPhone
- **What:** a real-phone pass of the script editor (keyboard, rotation, rails). Only a real device can check it.
- **Open:** `https://misfitscavern.com/projects` on the iPhone, sign in, open any project, tap Write (check: `/projects/<id>`).
- **Clicks:** tap into the script, type a line, rotate to landscape and back, open the Tools rail, tap Script.
- **See:** the keyboard never covers the line you type; the rail opens without a gap; rotating keeps your place.
- **Tap:** reply "phone OK" or name what broke (one screenshot).
- **Muse:** on OK, closes the BACKLOG §2 phone line; on a break, reproduces it in the mobile spec, fixes it, ships a PR.

## 2. #1216 (CI applies migrations): fix the production secret, then decide
- **What:** a PR that applies merged migrations to production and staging automatically. Its secrets exist (`STAGING_MIGRATE_DB_URL` and `PRODUCTION_MIGRATE_DB_URL`, updated Dec 16); the blocker is that the **production value's password is wrong (28P01, password authentication failed)**.
- **Open:** `https://github.com/lonerkd/MisfitsCavernB/settings/secrets/actions`, and the PR `https://github.com/lonerkd/MisfitsCavernB/pull/1216`.
- **Clicks:** `PRODUCTION_MIGRATE_DB_URL` › pencil (Update) › paste the production connection string with the current database password (Supabase › Project Settings › Database) › Update secret.
- **See:** the secret's "Updated" date changes; its value is never shown.
- **Tap:** paste the corrected string, then decide **Yes, apply automatically** or **No, keep applying by hand**. (`PRODUCTION_DB_PASSWORD`, for the drift check, is a separate secret and still unset.)
- **Muse:** Yes: re-runs #1216's check against production read-only, marks it ready, merges when green, dispatches `production-drift.yml`. No: closes #1216 with your reason.

## 3. House / Spotify
- **What:** House playlists and Spotify sync need a Spotify Premium account to prove playback.
- **Open:** `https://misfitscavern.com` › Home (the music pill) (check), then Settings › Connections › Spotify (check).
- **Clicks:** Connect Spotify, approve, return, press play on a House playlist.
- **See:** the track plays in the pill; a refusal shows a plain sentence, not a blank.
- **Tap:** the Spotify approve button, then "plays" or "silent".
- **Muse:** on "plays", records it verified; on "silent", reads the refusal text in the session notes `2026-11-08-spotify-refusals.md` and fixes the failing step.

## 4. Feel-checks (phone)
- **What:** the owner-only look at the Map gap, toast position, split bar and rotation (BACKLOG 3.41).
- **Open:** the same iPhone, `https://misfitscavern.com/projects/<id>` (check).
- **Clicks:** open Map; trigger a toast (save anything); drag the split bar; rotate.
- **See:** no empty strip under the Map, toast clear of the pill, split bar grabbable, no jump on rotate.
- **Tap:** one of four: Map ✓/✗, toast ✓/✗, split ✓/✗, rotation ✓/✗.
- **Muse:** each ✗ becomes a fix PR with a spec; all ✓ closes the line.

## 5. CodeQL dismissals #37, #18, #15
- **What:** three open alerts that are false positives of the query (this session's token gets 403, so only you can dismiss). Verified in the browser: **#37** links SSRF (critical, `app/api/links/route.ts`), **#18** MD5 (gravatar address), **#15** DOM HTML (script editor).
- **Open:** `https://github.com/lonerkd/MisfitsCavernB/security/code-scanning/37`, then `/18`, then `/15`.
- **Clicks:** Dismiss alert › pick the reason › paste the comment › Dismiss alert.
- **See:** the alert closes and leaves the open list.
  - **#37**: *False positive*: "Server requests go through host-fixed builders (links.ts, page-meta.ts) and guardedLookup for any other page; an extra check made CodeQL report new alerts (PR #1302), so the query does not recognise a check on the parsed address."
  - **#18**: *Won't fix* (or False positive): "MD5 is the address Gravatar requires for an avatar lookup, not a password or secret hash."
  - **#15**: *False positive*: "The HTML is the editor's own escaped markup (check the file before pasting; if it renders anything a person typed unescaped, leave it open and tell Muse)."
- **Tap:** Dismiss, three times (read #15's file line first).
- **Muse:** re-reads the alert list, updates 3.84.

## 6. Studio Home
- **What:** the project's Studio landing: what the page offers first, and the "Next" card.
- **Open:** `https://misfitscavern.com/projects/<id>?tab=overview` (check).
- **Clicks:** open it on a project with episodes or cuts; read the Next card and the Things panel.
- **See:** Next names one thing to do; "Also open" lists the rest (the unit gaps from #1325 are in it); Things shows "Still to answer for your episodes".
- **Tap:** a decision: **keep this order** or **name what should come first** (one line).
- **Muse:** applies the order in the brain's need ranking with a test, ships a PR.

## 7. Brain "Why this?" (island) and the hub's breakdown offers
- **What:** a "Why this?" slot on the island and breakdown offers on the hub; held because the island has no second-action slot and the hub has no script text.
- **Open:** a project's hub (`/projects/<id>`) with the island open (check).
- **Clicks:** tap a need on the Next card, then look for "Why this?" (it exists on the card, not on the island pill).
- **See:** the card explains its reason; the island pill only jumps.
- **Tap:** pick: **A** a second small button on the pill, **B** a long-press for the reason, **C** leave it on the card only.
- **Muse:** builds the pick (A/B need an island spec), ships a PR; for the breakdown offers, asks only whether the hub may read the script text.

## Exact links (Peter is signed in on the shared browser)
- Femme Fatale `43c8e3ec-4cd2-45b4-9c9a-e7a5eae8a7b4`: `https://misfitscavern.com/projects/43c8e3ec-4cd2-45b4-9c9a-e7a5eae8a7b4/prepro` and `/studio`.
- QA-Night Shift `51d7d84a-0bd7-47fa-80a8-fd9e48b3e3d9`: `https://misfitscavern.com/projects/51d7d84a-0bd7-47fa-80a8-fd9e48b3e3d9/prepro` and `/studio`.
- Use these for items 1, 4, 6 and 7 in place of `<id>`.
