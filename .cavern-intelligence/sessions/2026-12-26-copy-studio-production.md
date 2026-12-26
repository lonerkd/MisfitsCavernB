# 2026-12-26: copy audit, Studio production tools and casting, post and share (3.89 batches 2 and 3)

Errors in Breakdown, Continuity, the editor package and change impact that stopped at "Could not …" now say what to do; three em dashes in Breakdown and the cast breakdown became a colon or a comma; the "give it a beat" line is plain. Continuity's load error had no way out: it now has Try again, which reloads the story states and the characters. Safety and Risk had nothing to fix. `production-copy.test.ts` pins it and fails on a bare "Could not …" or a prose em dash in these five files.

Batch 3: the Casting Board, audition days, the pitch board, the finishing path and the file check. Every fallback error names the thing and the next step ("Could not cast" is now "Could not cast the role. Try again."); five em dashes in the Casting Board became sentences, one of them in the casting call a Jobs post carries; the finishing path's hidden "earned" note lost its dash. The pitch board's load error had no way out: it now has Try again. The pitch deck's errors already offered Retry. `studio-copy.test.ts` pins it.

Left (in the ledger): the fallback messages built in `lib/breakdown/api.ts` and `lib/studio/api.ts`.

**Verified:** see the PR's Verified line.
