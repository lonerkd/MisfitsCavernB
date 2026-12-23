# WF-1: guidance controls — Dec 4, 2026

The brief/guide spec (Nov 26, 2026) made the guidance escapes
first-class — skip, guidance off, unlock on demand, mute — and Slices
0–1 shipped the question placement without the control set. The
workflow-personalization audit (Dec 3) named it plainly: the guide's
promised off-switch was never built. This is that build.

Three switches, per the salvaged design in lib/guides/guidance.ts:

- **Off, per account** — `ui_prefs.guidance.off` (Settings › Workspace
  › Guidance). The guide panel shows its off state, the brief drops
  its "what moves it forward" nudges, and the brain raises no brief
  or guide needs for the viewer. The brief itself — the project's
  answers — stays right where it was.
- **Off, per project** — `projects.settings.guidanceOff`, the owner's
  call like "Open all": flipped from the guide panel, written through
  patchProjectSettings. No migration — the settings jsonb and the
  ui_prefs RPC already carry both.
- **Mute, per project** — `ui_prefs.guidance.mutedProjects`, flipped
  from the guide panel's head. Pushes stop for that viewer on that
  project (Home's line, the hub's next-up, the island); the guide and
  the brief stay exactly as reachable as they were. Muting silences
  callouts, never doors.

The gate lives in one place: `recommend()` takes the viewer's
resolved GuidanceState and, while it says no pushes, brief- and
guide-domain needs stay out of every push surface. All three
consumers (hub next-up, Home's line, the island's brain controls)
resolve the same state through useGuidance. Defaults are untouched:
a viewer who never touches a control gets the guided pass, as
specced.

No toggle removes a tool or a role's ability to finish its job —
guidance is a layer over the work, never the work itself.

Sequencing note: PR #925 (brain memory) touches the same recommend
call in ProjectBrainLine (it adds the dismissed set). Whichever lands
second rebases; the two options compose.
