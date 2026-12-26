# 2026-12-25: 3.76 live channels measured, not built

On the local stack a Studio page opens 27 to 31 Realtime channels, each its own topic, with no visible load cost (about 2 s warm). Numbers are in BACKLOG 3.76. The shared channel stays open until Peter measures on his own account: the saving is on the database side. Other buildable items remain in 3.76 (the Lounge unread count, the repeated project-row read), so it stays in section 3.

**Verified:** measured with a throwaway Playwright spec (not committed) counting `phx_join` frames; docs only otherwise.
