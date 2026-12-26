# Session - 2026-12-26: casting, the supervisor and the live day on the phone spec (BACKLOG 3.41)

Four surfaces joined `e2e/phone-core-surfaces.spec.ts`: Studio's Cast and Script supervisor tools, `/direct/[projectId]` and `/cast`. Each opens and fits at 393x852 and 852x393: no page error, no blank screen, no sideways scroll, no control stuck under the island. No code change was needed. **Verified:** both orientations pass on a production build against the local stack. **Not verified:** a populated list (the seed has no candidates or takes) and a real iPhone.
