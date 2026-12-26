# 2026-12-25: phone clipping found by the flaw sweep (BACKLOG 3.89)

Root cause of most of it: `.page section { padding: 0 }` in the Studio stylesheet, left to undo a global `section` rule that no
longer exists, beat every section's own class. Studio cards (the breakdown's blocking card first) sat flush against their
borders on both widths. Removed.

Also: the scene colour swatches wrap (two of eight were off a phone screen), the job page's "Close the posting" switch wraps instead of running off the right, and a job card keeps its one meta line, ending a long
project title in an ellipsis.

Manage portfolio: the media title and link fields were about 30px wide on a phone. The row wraps.

Home's long "Open <project>" button was fixed the same way by another pull request while this one was open.

`e2e/phone-clipping.spec.ts` guards all of these but the job card, whose unit test pins its one meta line.

**Verified:** see the PR's Verified line.
