# Session - 2026-12-03: the island deck becomes a contextual expansion

Owner, same evening: "idk why share tab is in the island so prominently, also the tools and stuff u added seems to not be working, nor is what i had in mind, needs to be more like a contextual expansion much like the caps lock where its dependant on context, not a preset few" — with a screenshot of the Studio › Library deck: two standing brief-progress pills, Add a note, Next tab, and a prominent "Share tab [t]".

Diagnosis first, because half of the complaint was a bug, not a design taste:

- **The deck machinery was alive** (the #890 caps-race fix holds: the key handler is registered once on mount and gates inside itself; clicks dispatch the descriptor actions).
- **The brain pills for brief and guide needs were dead.** `BrainIslandControls` offered the top-ranked needs whose fix place the Studio page cannot open — brief needs point at the hub's `#brief` anchor, guide steps point at hub anchors or the editor. The page's `navigate()` refuses any non-Studio place and returns `false`; the action's `onClick` discarded the return, so the pill rendered, took a deck key (the second one even took **Q**, the Create slot's key, by free-key fill), and did literally nothing on click or keypress. For a project in development the top-ranked needs are usually brief needs, so the common case was the dead one. `lib/brain/island.ts` already stated the rule — "a control whose fix place cannot be opened from here is not offered; a button that goes nowhere is a lie" — and the caller's gate broke it.
- **Share stood on every Studio tab but one** because the Studio page published it unconditionally; it was the suite's only standing `slot: 'share'` publisher.

What changed:

- **`BrainIslandControls` offers only what Studio can open.** Its `where` gate now requires a Studio place on a shown tab (`place.kind === 'studio' && shownTabs.has(place.tab)`). The gate runs before the limit inside `brainControls`, so lower-ranked Studio needs surface instead of dead hub needs eating the two slots. The B2 brain read itself (needs / rank / assemble) is untouched.
- **The hub publishes the next-ups.** New `components/projects/hub/HubIslandControls.tsx`: the project hub — which published no island descriptor at all, the gap named since Nov 26 — now offers the brain's ranked next-ups (the same list the cavern draws from) as deck actions, the lead claiming the Jump slot (W). A click follows `placeHref`, the same idiom ProjectCavern's doors already use, so brief, budget, casting and guide items all open their real fix place. A quiet read publishes nothing and the island keeps its route face.
- **Share loses its standing pill.** The Studio page no longer publishes `open-share`; a doctrine comment marks the slot as claimed only by a context holding something shareable. The Share tab itself is unchanged, one click away in the tab bar.
- **Backlog 4.1 gains the dated note** (contextual rework; what remains open there: every other page and Studio view registering its own slotted actions, the Lounge's Live), and the island coverage reference is regenerated (7 stages; the Studio row loses `open-share`; the hub controls appear).

Pin tests: two new cases in `BrainIslandControls.test.tsx` (a brief-only project offers Studio nothing — the owner's exact screenshot case; the gate runs before the limit, so a budget need behind brief needs still surfaces), five in the new `HubIslandControls.test.tsx` (publishes next-ups with the lead on Jump; clicking pushes the brief anchor and the money view; the two-item limit; a quiet read publishes null; the actions leave when the read goes quiet), and four source-scan pins in `island-actions.test.ts` (no standing share in the Studio page; note and next-tab survive; the Studio gate is in the source; the hub page renders the new controls).

Trade-offs, named plainly:

- **Brief progress leaves the Studio deck.** The pills were the owner's screenshot complaint twice over — they were fixtures, and they were dead. Brief needs now live where they can be acted on: the hub's deck, one tap from the hub itself. If a brief glance inside Studio is wanted later, it belongs in the Studio's own chrome, not in deck slots.
- **The hub's actions are built from data, so the coverage generator lists the stage with no static controls** — the same "(computed)" pattern other dynamic publishers use; the behaviour is pinned by the component test instead.
- **No browser look from the build environment.** The deck's rendering is unchanged machinery (descriptors, slots, caps keys all pre-existing and covered by their own tests); the new behaviour is pinned at the descriptor level. A by-eye pass on the live preview remains the owner's.

Verification: targeted tests (25) plus the full suite, typecheck, lint on the touched files and a production build on the final tree (numbers in the PR body); `eslint-suppressions.json` unchanged vs main. No migration in this PR.
