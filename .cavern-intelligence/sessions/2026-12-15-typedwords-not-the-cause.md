# 2026-12-15 — typedWords is not the writing-loop over-count (3.78)

The scheduled smoke's `writing-loop.spec.ts` reads 7 typed words for "Sam lights a match and waits. " typed fast and 6 typed key by key; the backlog suspected `typedWords` (`lib/writing/core.ts`, #1133). Simulated it: 20,000 random chunkings of that sentence from four starting texts (empty, a heading, a half word, a trailing name) all sum to the true word count. A regression test now pins that (`lib/writing/core.test.ts`). The extra word is in how the editor passes edits to the counter; a cloud container cannot run the editor against a local stack, so that look is left (backlog 3.78 item 3 says so).

Verified: the simulation and the new unit test. Not verified: the editor call site in a browser (no local Supabase here).
