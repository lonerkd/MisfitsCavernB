# 2026-12-07 — island-call spec: named steps, more room

The nightly's last red shard was `island-call` (a bare "Test timeout of 120000ms" on both tries, so the log named no line). It passed on the earlier Dec 7 run, after #1051, so it is timing-dependent. The spec now runs as named `test.step`s (open the room, join, leave the Lounge, mute/unmute, open the deck, back to the room, leave from the island) and has 200 s instead of 120 s, so a slow runner passes and a real hang fails with the step's name. No app code changed.
