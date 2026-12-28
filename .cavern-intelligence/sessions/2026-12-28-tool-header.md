# 2026-12-28 · One header on Production tools

**Owner, 2026-12-28:** "for all tools of the cavern we dont need three different things all taking up huge screen real estate, naming what tool and where u are, also the tools title should be above of next up".

**Before:** a Production tool opened with the section title (Prep, Shoot, Office) as its own band, then the Next up card, then the tool's own header with its name: three stacked pieces, and the tool's name below Next up.

**After:** one header leads (`components/studio/tabs/ProductionTab.tsx`): its eyebrow says where you are (section · group), its title names the tool, then Next up. The tool's own header sits under it as the nested level (`UnderTabHeaderContext`), and where its title is the same name (`ShownToolTitleContext` in `components/studio/ToolHeader.tsx`) the name is kept for screen readers only, so it shows once; its purpose, counts, search and actions stay. On a phone the eyebrow hides as before, so the header is one line. A view outside the project's pack shows the section title alone.

**Tests:** `components/studio/tabs/header-order.test.ts` pins the order (the one header before Next up, no `SectionHeader`); `e2e/phone-landscape-tool.spec.ts` now expects one level-2 heading and takes the first heading of the tool's name.

**Not checked:** not looked at on a real screen (this session has no browser); the e2e change was not run.

**Not in this PR:** Story and Post open with one tab header and a smaller tool header, not three bands; they were left as they are. Deleting old branches is the owner's (a session gets 403; list in `branches-to-delete.md`).

Merged unchecked at the owner's word (2026-12-28). The look is in BACKLOG §2, To verify (browser looks owed).
