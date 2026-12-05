# 2026-12-05: Locked scene numbers (wishlist 4.9)

**What:** the editor's Script › Validation section gains **Lock scene numbers**. Locking writes each heading's number into the text as Fountain's `#12#`. A scene added after that numbers 12A or 12B (A1 before the first scene), so no other scene's number moves. "Fix added scenes' numbers" writes those letters in too, and Unlock (asked first) takes all the numbers out.

`lib/scriptos/scene-numbers.ts` is the one source of these numbers. The Preview, the PDF (both margins, locked scripts only, marker stripped), the FDX `Number` attribute and the Runtime panel all read it. **Fixed on the way:** the Preview's scene numbers had not shown at all. The page wrapper's `content-visibility: auto` clips paint to its box, which cut off the numbers in the margins, and their colour was `--fg-dim` on the white page. The wrapper now reaches 56px into each margin (desktop only), and the numbers are `#555`. The spec checks they are painted.

**Decided:**
- No migration in this slice: the numbers live in the script text, Fountain's own convention, so they survive export and import.
- The editor's heading list shows headings without the marker. It holds copies with the same ids, and `sceneAtCaret` now matches by id.

**Left (backlog 4.9):** a text column for `scenes.scene_number`, so the Studio and the schedule show 12A; OMITTED for cut scenes; the Script tab's Scene Breakdown table; A/B pages and locked pages.

**Verified:** typecheck, lint, the unit suite and the build pass. `e2e/scene-numbers-lock.spec.ts` and `e2e/editor-gutter.spec.ts` passed against the local stack. In the Preview, the added scene reads 1A and the next stays 2.
