# 2026-12-24: .fdx export, forced page breaks (BACKLOG 3.56)

- The export wrote `===` as an Action paragraph, so Final Draft would show the characters. It now marks the paragraph after it `StartsNewPage="Yes"`, which the importer reads back.
- A break with nothing after it is not written; two in a row are one. A break before the first paragraph is written but not imported back (nothing to break).
- Not checked in Final Draft itself.

**Verified:** see the PR's Verified line.
