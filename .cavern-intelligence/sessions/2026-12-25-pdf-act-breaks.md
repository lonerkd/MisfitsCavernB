# 2026-12-25: act breaks in the screenplay PDF (4.9)

The PDF printed `# ACT ONE` and `= synopsis` lines as plain text inside the script. `paginate` now treats a top-level section as an act break (new page, title centred, upper-case, no marker) and leaves synopses and deeper sections out, the Fountain rule. `DrawOp.center`; `export.ts` draws it centred. Locked-page labels read the same layout.

Verified: `vitest run lib/scriptos` (969 pass); I rendered a two-act PDF with jsPDF and `pdftoppm` and looked at both pages (title centred, act two on its own page, no markers). Not verified: the full editor export button in a browser.

A section under level one ("## Sequence") and a synopsis are outline only and stay off the page, as in Fountain's own rules; a script with no `#` lines paginates exactly as before (the existing `paginate` tests pin it).
