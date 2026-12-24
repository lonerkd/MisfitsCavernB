# 2026-12-24: the logged-out surface is pinned (BACKLOG 3.49)

`tests/integration/anon-surface.test.ts`: the functions `anon` can call are exactly the listed 22, and no guessed, empty
or wrong-kind link token opens or writes anything, signed out or as an outsider. Test only.

**Not built:** the "REVEAL-ISO-1" spec and its Gate 0 decisions O1-O4 were named in the task but are not in the
repository, so nothing from them was implemented.

**Verified:** the spec passes on a reset local stack; it fails with an extra anon function added and with
`get_shared_project` made to answer any token. No screen changed.
