# 2026-12-19 — A long script is read off the main thread

From the editor walk (Dec 12): "the Write view renders every line of a long script at once". Measured on the owner's
account in his Chrome (look only, a 10,477-line sample script, Dec 19, nothing copied from it): drawing was not the cost.
A caret move re-rendered about 86 components in about 15 ms; idle, the page was quiet. The cost was reading the script:
`parseScript` plus the character and lint passes ran inside the editor page's render on every keystroke and again each
time a piece of the project's context arrived after opening, about 300 ms each on a long script (bursts of 260–700 ms
were seen in the first half minute after opening). A 9,181-line test script reads in 110–170 ms in node.

## Shipped
- `lib/scriptos/read-script.ts`: `readScript(source, format, context)`, the reading the page did inline, pure.
- `lib/scriptos/read-script.worker.ts`: the same reading in a Web Worker.
- `components/editor/useScriptReading.ts`: a short script (up to `READ_OFF_THREAD_CHARS`, 60,000 characters, about 50
  pages) is read in place as before. A long one is read in place once when it opens, so it never shows unstyled, then
  in the worker: one job in flight, only the newest text sent next, the last reading on screen until the next is ready.
  A worker that cannot start or fails sends the editor back to reading in place.
- The editor page uses the hook instead of its inline `useMemo`.
- `performance-budget.json`: /editor 612 -> 615 (measured 612.4: the reading hook rides in the editor chunk; 3 kB headroom against build drift as on Dec 16); /welcome's line (428) already covers the worker-URL helper webpack's runtime gains on every page.

## Not done
- The Write view still lays out every line (it costs little now that reading is off the thread); windowing it would
  risk the caret alignment the owner asked to keep, so it is not built.

Verified: typecheck 0; lint 0 errors; `npm run test` 742 files / 5,797 tests pass, with `read-script.test.ts` (reading,
empty, a structured-clone round trip as a worker does) and `useScriptReading.test.tsx` (short in place, long in place
then worker with one job in flight and the newest text sent, fallback when the worker fails); `npm run build` 0, the
worker emitted as its own chunk; `npm run budget` all 57 pages within budget.
Not verified: typing in a long script on a real screen by the owner (the look in his Chrome was read-only).
