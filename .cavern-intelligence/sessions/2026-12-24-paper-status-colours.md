# 2026-12-24: fixed status colours on Paper (BACKLOG 3.35)

- Your own reaction and the in-room voice button used a fixed `#ff7a4d` as text (1.69:1 on Paper); both write in `--fg-strong` on their accent tint (accent on the tint was 4.25:1). The voice join label was near-black on Paper's dark green; it uses `--bg`. The success toast icon and the Lounge online dots use `--ok`, the offline dot a faint ink; the crew profile's OPEN label uses `--ok`.
- `components/lounge/paper-status-colours.test.ts` pins the files and the Paper contrast of `--accent` and `--ok`.
- `.stampSky` stays: the call sheet's sky is a fixed drawing in every theme.
- Left in 3.35: more click surfaces in `scripts/theme-scan.mjs` (in another open PR at the time).

**Verified:** see the PR's Verified line.
