// Your role (a card on Your day): the projects someone is crew on, not the ones they run.
// A person can hold two projects with the same name, theirs and a copy someone else runs
// (a second account of theirs, or a collaborator's duplicate). The card then names whose it is
// and lists it after the rest, so "you can't edit the budget" is never read as being about their own.

export interface RoleCardProject { id: string; title: string; creator_id?: string | null }

export interface RoleCardLabel {
  /** Who runs it, as "@name", or null when the name did not load. */
  runBy: string | null;
  /** True when the person also runs a project of the same name: this one is not theirs. */
  sameNameAsYours: boolean;
}

const titleKey = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');

/** For each project id the person is crew on: whose it is, and whether it shares a name with one of their own. */
export function roleCardLabels(
  crewOn: string[],
  projects: RoleCardProject[],
  userId: string,
  usernames: Map<string, string>,
): Map<string, RoleCardLabel> {
  const own = new Set(projects.filter((p) => p.creator_id === userId).map((p) => titleKey(p.title)));
  const byId = new Map(projects.map((p) => [p.id, p]));
  const out = new Map<string, RoleCardLabel>();
  for (const id of crewOn) {
    const p = byId.get(id);
    if (!p) continue;
    const name = p.creator_id ? usernames.get(p.creator_id) : undefined;
    out.set(id, { runBy: name ? `@${name}` : null, sameNameAsYours: own.has(titleKey(p.title)) });
  }
  return out;
}

/** The role cards in order: the projects with a name of their own first, the same-named copies last; otherwise as given. */
export function orderRoleCards<T extends { project_id: string }>(roles: T[], labels: Map<string, RoleCardLabel>): T[] {
  const late = (r: T) => (labels.get(r.project_id)?.sameNameAsYours ? 1 : 0);
  return roles.map((r, i) => ({ r, i })).sort((a, b) => late(a.r) - late(b.r) || a.i - b.i).map(({ r }) => r);
}
