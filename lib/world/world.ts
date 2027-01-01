// World building (4.11): locations, lore, rules, timeline, continuity.

export type WorldLocation = { id: string; name: string; description: string; mood: string; lat?: number; lng?: number };

export type WorldLore = { id: string; title: string; body: string };

export type WorldRule = { id: string; rule: string };

export type WorldTimelineEvent = { id: string; when: string; what: string };

export type World = {
  projectId: string;
  locations: WorldLocation[];
  lore: WorldLore[];
  rules: WorldRule[];
  timeline: WorldTimelineEvent[];
};

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The World tool header's one line of counts ("3 places · 1 rule · no lore or timeline yet"). */
export function worldSummary(w: Pick<World, 'locations' | 'lore' | 'rules' | 'timeline'>): string {
  const parts = [
    w.locations.length ? count(w.locations.length, 'place') : null,
    w.lore.length ? count(w.lore.length, 'lore entry', 'lore entries') : null,
    w.rules.length ? count(w.rules.length, 'rule') : null,
    w.timeline.length ? count(w.timeline.length, 'timeline event') : null,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Nothing written yet';
}

export function emptyWorld(projectId: string): World {
  return { projectId, locations: [], lore: [], rules: [], timeline: [] };
}

export function addLocation(w: World, loc: WorldLocation): World {
  return { ...w, locations: [...w.locations, loc] };
}
