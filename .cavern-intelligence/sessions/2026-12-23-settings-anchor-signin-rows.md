# 2026-12-23: live-walk leftovers and sign-in proof (BACKLOG 3.83, 3.82)

- **A Settings section address did nothing on a fresh load** (where a sign-in connect returns): the page was still loading when the browser looked for the section. It goes there once loaded, and sections stop below the sticky search bar (jump chips too). "Sign-in methods" has a chip.
- **Sign-in methods buttons** were all named "Connect" / "Disconnect"; each now names its provider.
- **People open to work** no longer lists the person looking.
- **Island going stale:** not reproduced again (Studio overview, post and Back twice: the island's section followed, no selected zone left). Line dropped from 3.83.
- **Settings narrow column:** opens on Account at 1280, 700 and 390 px; nothing to change.
- **3.82:** signed-in search passes `e2e/search.spec.ts`; production's identity counts are recorded in the backlog item. No auth setting changed.

**Verified:** see the PR's Verified line.
