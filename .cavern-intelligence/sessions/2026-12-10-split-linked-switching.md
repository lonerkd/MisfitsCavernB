# 2026-12-10 — split screen: panes share the project, every Studio tab in the pane menu

Owner order (Dec 10): fix split screen and linked panes, project and tool switching via the
island, intuitive switching with options, syncs of both. Audit + sliced plan in the owner's
SPLIT-LINKED-SWITCHING spec; filed as backlog 3.67. This PR is slice 1, the worst breakage:

**Panes diverged on project.** The active project lived in `localStorage mc_active_project`
with no `storage` listener: each split pane boots its own OS store, so switching project in
one pane left the other on the old project indefinitely (same across tabs). Boot now follows
the key (`followProjectSwitches` / `projectToAdopt` in `lib/os/boot.ts`): a known, different
project id written by another frame is adopted with its realtime channel and details; a
removal (sign-out elsewhere) and unknown ids are never adopted. The writer never receives its
own storage event, so it cannot loop. Linked governs attention sync, never identity sync.

**Pane tool menu missed three of six Studio tabs.** `SURFACES` had no Overview, no Share and
no Production root. It now lists the six tabs in order with the paired scene tools inside
their tab; a bare Production tab names itself Production (it opens on Readiness).

**Close exited to pane A** whatever you were working in; it now exits to the last-worked pane
(frame focus blurs the parent with the frame active; pane-bar interaction counts too).

Left in 3.67: two-way scene attention (Breakdown/Schedule follow, Studio selection moves the
script), the island inside split (the dock hides on `/split` today — no deck or project
switcher there at all), the deck publishing sweep (T share claimed nowhere), one project verb.
