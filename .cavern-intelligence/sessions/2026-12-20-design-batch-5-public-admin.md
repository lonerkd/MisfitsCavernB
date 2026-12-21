# Design batch 5: public pages, Auth, Welcome, Admin

- 123 off-scale padding/margin/gap values across the public pages (shared project, board, review, sign, portfolio), Welcome, Auth, Community, Admin and the landing/legal/ad components snapped to the 2px scale.
- 47 admin and review form fields (the Admin screens for brief questions, channel presets, crafts, formats, hub and reports; the review client; the brand kit and deliverables panels; Brief and path rule rows) moved onto the shared `Input`, `Select`, `Textarea` and `Button`, where the element carried only cosmetic field styling.
- Left as they are: the auth form (its own floating-label inputs), buttons and fields that carry layout in their style prop.
Verified: tsc, eslint, vitest, build. Not verified: the screens in a browser or the Playwright specs; the public pages in particular should be looked at (signed-out) before merge.
