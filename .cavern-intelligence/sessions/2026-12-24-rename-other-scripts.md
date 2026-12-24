# 2026-12-24: renaming a character reaches the project's other scripts (BACKLOG 3.18)

The rename rewrote the open script and the project's one character row. Another script still said the old name, and its next scene sync (selecting it in the Studio is enough) made the old character again. Reproduced with two scripts on a local stack (`['NORA', 'NORA JAY']`). The editor now rewrites every other script of the project, branches included, through its shared document where it has one, and names any it could not change.

Places are not checked (see 3.18).

**Verified:** see the PR's Verified line.
