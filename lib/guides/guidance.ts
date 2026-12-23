// Guidance, controlled (WF-1): how much of the guided pass a person gets
// is a setting they control, per project and overall — the brief/guide
// spec's first-class escapes (Nov 26 2026), built at last. The guided pass
// stays the default; these are the ways out of it, and none of them takes
// a tool away:
//
//   off, per account   — ui_prefs.guidance.off: my guidance is off
//                        everywhere. The guide panel shows its off state,
//                        the brief drops its "what moves it forward"
//                        nudges, and the brain raises no brief or guide
//                        needs for me. The brief itself — the project's
//                        answers — stays right where it was (carve mode).
//   off, per project   — projects.settings.guidanceOff, the owner's call
//                        (it changes the project for everyone, like
//                        "Open all"): no guided pass on this production.
//   mute, per project  — ui_prefs.guidance.mutedProjects: the pushes stop
//                        for me on this project (no brief/guide needs on
//                        Home, the hub's next-up or the island) while the
//                        guide and the brief stay exactly as reachable as
//                        they were. Muting silences callouts, never doors.
//
// Pure — no Supabase import — so the engine, the brain and the panels all
// resolve the same state from the same pieces and can be tested plainly.

/** The account's guidance choices (profiles.ui_prefs.guidance). */
export interface GuidancePrefs {
  /** Guidance off everywhere, for this person. */
  off: boolean;
  /** Projects whose guidance pushes are muted for this person. */
  mutedProjects: string[];
}

export const DEFAULT_GUIDANCE_PREFS: GuidancePrefs = { off: false, mutedProjects: [] };

/** Tolerant reader for ui_prefs.guidance: the defaults when it was never set (or is unusable). */
export function toGuidancePrefs(raw: unknown): GuidancePrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_GUIDANCE_PREFS;
  const r = raw as Record<string, unknown>;
  return {
    off: r.off === true,
    mutedProjects: Array.isArray(r.mutedProjects) ? r.mutedProjects.filter((x): x is string => typeof x === 'string') : [],
  };
}

/** A person's guidance state on one project, resolved from every switch that speaks to it. */
export interface GuidanceState {
  /** Guidance is off for this viewer on this project — by their account switch or the project's. */
  off: boolean;
  /** The off came from the project itself (the owner's call), not the viewer's account. */
  projectOff: boolean;
  /** This viewer muted this project's guidance pushes. */
  muted: boolean;
}

export const GUIDANCE_ON: GuidanceState = { off: false, projectOff: false, muted: false };

/**
 * The state for one viewer on one project. Account-off wins everywhere;
 * the project's own off speaks for the project; mute is the viewer's
 * alone. A viewer who never touched a control gets GUIDANCE_ON — the
 * guided pass, as specced, is the default.
 */
export function resolveGuidance(
  prefs: GuidancePrefs,
  projectOff: boolean,
  projectId: string,
): GuidanceState {
  return {
    off: prefs.off || projectOff,
    projectOff,
    muted: prefs.mutedProjects.includes(projectId),
  };
}

/**
 * Whether guidance may push at this viewer on this project — the island,
 * Home's quiet line and the hub's next-up hear nothing from the brief or
 * the guide while this is false. No state at all (a read nobody resolved
 * guidance for) means the default: pushes on.
 */
export function guidancePushes(state: GuidanceState | null | undefined): boolean {
  return !state || (!state.off && !state.muted);
}

/** The mute switch for one project: the prefs with this project muted (or unmuted). Capped like the dismissed list. */
export function withProjectMuted(prefs: GuidancePrefs, projectId: string, muted: boolean): GuidancePrefs {
  const rest = prefs.mutedProjects.filter((id) => id !== projectId);
  return { ...prefs, mutedProjects: muted ? [...rest, projectId].slice(-200) : rest };
}
