# 2026-12-07 — The script paginator (slice 1)

The PDF writer laid out pages inline while drawing, so nothing else could know which page a line lands on. `lib/scriptos/paginate.ts` is now the one pure layout (page size, margins, element columns, keep-with-next for headings and cues, MORE / CONT'D splits, scene numbers on the heading's first line); `exportScriptAsPdf` only draws its operations. `pageOfLines` maps each line to its page, which slice 2 (locked pages, A/B pages) freezes in a lock.

Output is meant to be identical to the old layout. Verified: typecheck, `lib/scriptos` tests (new `paginate.test.ts`: breaks, heading keep, scene number on the heading only, line-to-page map).

Left: slice 2, store the page map at lock time; pages added later print as 12A, removed pages as OMITTED.
