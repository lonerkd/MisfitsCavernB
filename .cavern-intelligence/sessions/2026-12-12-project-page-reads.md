# 2026-12-12 — the project page reads its brain once

**Why:** measured in a real browser on the owner's account, a large project's page made 128 database reads before it settled, and 65 of them were exact copies. The same set of reads fired at about 0.9 s, 1.1 s and 4.3 s: the brain's assembly (`lib/brain/assemble.ts`, about 25 to 30 reads per project) ran three times. The hub's `useProjectBrain` read once while the brief and the Guide were still loading and again when they arrived, and the island's `BrainIslandControls` read once more through the shared path with a different viewer key, so its cache never matched.

**What changed:**
- `lib/brain/assemble.ts`: the raw reads moved into `readProject`; `projectReads` shares one read per project while it is in flight, whoever asks (hub or island, shared or not, any viewer or brief). Each caller still builds its own input and assembly from those rows, so the viewer, brief and Guide differences stay per caller. The pending entry is dropped when it settles, so the next ask after that reads fresh: no staleness beyond what was already there. `clearSharedBrainReads` clears it too.
- `components/projects/hub/useProjectBrain.ts`: a `ready` option (default true). The project page passes ready once the project, progress, brief and Guide have loaded, so the hub reads once with everything, not once early and again later. If ready never comes it reads after 5 s anyway (`EXTRAS_WAIT_MS`), so a slow brief cannot leave the hub empty.
- Tests: `assemble.test.ts` proves two simultaneous asks read each table once and the next ask reads fresh; `useProjectBrain.test.tsx` proves it waits for ready, reads after the wait, and reads at once by default.

**Measured, not changed:** Studio opened with 16 reads and one copy, so it does not repeat the assembly. `useLiveRows`' double reload stays (its comment states the correctness reason); it is in BACKLOG 3.72.

**Verified:** `npm run typecheck`, `npm run lint` (0 errors), `npm run test` (675 files passed), `npm run build`. Not verified on the live site: production deploys were rate limited when this was written, so the new read count is to be measured once it deploys.
