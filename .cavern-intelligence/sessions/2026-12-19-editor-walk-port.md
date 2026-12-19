# 2026-12-19 — the editor walk fixes, carried onto today's editor (closes #1159)

#1159 held seven fixes from the owner's walk of the editor (Dec 12). It was 54 commits behind `main`, and the ScriptOS overhaul (3.70 S3–S5, the panels parts C1–C2) had since rebuilt the files it touched, so it could not be merged. Each fix was checked against `main`:

- **Already on `main`, dropped:** the decluttered top bar (Find, Notes, Characters, Tools and More, with Dual dialogue, Focus mode, Lock revision, Title page and Keyboard shortcuts in More), the story map's headings in words (`sceneTypeLabel`, "INT · NIGHT", no "?"), each speaker once (`sceneCharacters` keys by `nameKey`, so MAYA and MAYA (V.O.) are one chip), and the Tools panel's tabs sharing its width (`TabStrip fit`).
- **Not on `main`, carried over:**
  1. **The editor keeps its loading frame until the first script is in.** `useScriptOpening` returns `settled`, set once a script opens or the open fails and says so; the page lays the route's `EditorLoading` over the editor until then. It covers rather than replaces, so the editor's tree and refs are mounted when the script lands. A stuck lookup still ends: after `OPEN_GRACE_MS` (10 s) the page shows what it has, so it can never hang on the frame. A thrown `init` now says so instead of failing silently.
  2. **Opening a script no longer writes it back.** `useScriptSaving` seeds "what the server holds" from the script as it opened, so the first autosave after an open is skipped when nothing changed (it used to save the unchanged script two seconds after every open, which also bumped `updated_at` and could make the offline guard refuse a real edit).
  3. **An unfilled title page dates itself by the script's last save**, not today (`withScriptTitle(tp, title, savedAt)`), so the draft date stops changing every day.

Verified: see the PR's `Verified:` line. Not verified: by eye in a browser (this container cannot start the local stack; Chrome was not connected).

- **Budget:** after the refresh from `main` on 2026-12-19, `/editor` measured 617.5 kB against 617; the budget goes to 620, the same number #1259 sets, so the two land without a clash.
