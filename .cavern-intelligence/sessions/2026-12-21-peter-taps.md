# 2026-12-21: Peter's taps, step by step (Muse drives the browser; Peter taps or decides)

Prep done here; nothing dismissed, no secret changed, #1216 not touched. Routes marked (check) are my reading of the app, not clicked.
Format: **What** · **Open** · **Clicks** · **You should see** · **Your one tap** · **Muse next**.

## 1. Editor on iPhone
- **What:** a real-phone pass of the script editor (keyboard, rotation, rails). Only a real device can check it.
- **Open:** `https://misfitscavern.com/projects` on the iPhone, sign in, open any project, tap Write (check: `/projects/<id>?tab=write`).
- **Clicks:** tap into the script, type a line, rotate to landscape and back, open the Tools rail, tap Script.
- **See:** the keyboard never covers the line you type; the rail opens without a gap; rotating keeps your place.
- **Tap:** reply "phone OK" or name what broke (one screenshot).
- **Muse:** on OK, closes the BACKLOG §2 phone line; on a break, reproduces it in the mobile spec, fixes it, ships a PR.

## 2. #1216 (CI applies migrations): secrets and close decision
- **What:** a PR that applies merged migrations to production and staging automatically; it waits on database secrets and your yes.
- **Open:** `https://github.com/lonerkd/MisfitsCavernB/pull/1216`, then `…/settings/secrets/actions`.
- **Clicks:** (a) read the PR title and its "what it needs" list; (b) Settings › Secrets and variables › Actions › New repository secret: add `PRODUCTION_DB_PASSWORD` (also fixes the drift check) and the staging one the PR names.
- **See:** the secrets listed by name only.
- **Tap:** decide **Yes, apply automatically** or **No, keep applying by hand**; and paste the secret values yourself (Muse never sees them).
- **Muse:** Yes: marks #1216 ready, runs a migration-free dry run, merges when green, dispatches `production-drift.yml`. No: closes #1216 with your reason and keeps the by-hand procedure.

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
- **What:** three open code-scanning alerts that are false positives of the query (this session's token returns 403, so only you can dismiss). I could not read which number is which; the five known false positives are in BACKLOG 3.84 and the reasons below match them.
- **Open:** `https://github.com/lonerkd/MisfitsCavernB/security/code-scanning/37` (then `/18`, `/15`).
- **Clicks:** Dismiss alert › choose the reason › paste the comment › Dismiss.
- **See:** the alert's file; match it to a row:
  - `components/ui/Avatar.tsx` → **False positive**: "The address is checked (http(s), blob, same-origin path, image data; Avatar.test.tsx). The query does not recognise the check."
  - `app/api/links/route.ts` or `lib/integrations/safe-fetch.ts` → **False positive**: "Host-fixed builders (links.ts, page-meta.ts) and guardedLookup guard the address; an extra check made CodeQL report new alerts (PR #1302), so it was left."
  - `scripts/demo/build.ts` (md5) → **Won't fix**: "md5 only derives a stable demo uuid, not a secret; changing it would change every demo id."
  - `public/sw.js` → **False positive**: "The address goes through new URL(p, origin) with an origin check."
  - Anything else: leave it and tell Muse the file.
- **Tap:** Dismiss, three times.
- **Muse:** re-reads the alert list (needs a token with `security_events`), updates 3.84 and removes the done lines.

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
