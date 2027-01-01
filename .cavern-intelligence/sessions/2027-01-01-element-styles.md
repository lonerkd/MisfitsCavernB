# 2027-01-01 · Element styles in the PDF (4.9)

A short list of script elements (scene heading, character name, parenthetical, transition) can print bold, italic or bold italic in the PDF, chosen per script in the Title Page dialog ("How these print in the PDF") and saved with it as one `styles` line (`slug=bold;transition=italic`) in `script_metadata.title_page`, the same place as the page header, so no migration. `paginate` now tags every drawn line with its element type and the PDF writer sets the font per line; nothing chosen prints exactly as before.

Left (S): the on-screen Preview and the FDX export do not take the styles; underline is not offered (jsPDF has no underline font style).

Verified: unit (`element-styles`, `paginate`, `export-styles` with a fake jsPDF, `TitlePageModal`); `e2e/editor-element-styles.spec.ts` passes on the local stack (a writer picks Bold for scene headings and Italic for transitions, the row in `script_metadata` holds `slug=bold;transition=italic`, and the dialog shows them after a reload); looked at the control in a screenshot (the legend overlapped the first label, fixed). Not verified: a PDF opened in a viewer to see the bold heading.
