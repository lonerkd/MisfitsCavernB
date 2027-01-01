// How a role-tool record names its scenes and character. A record links to real rows (`scene_ids`, `character_id`) and keeps
// the typed text as a label: the link wins when it resolves; a link that no longer resolves falls back to the label.

export interface LinkableScene { id: string; scene_number: number; heading: string | null; title: string }

/** "12 · INT. KITCHEN - DAY": how a scene is named in a picker. */
export function sceneOption(scene: LinkableScene): string {
  const name = (scene.heading || scene.title || '').trim();
  return name ? `${scene.scene_number} · ${name}` : String(scene.scene_number);
}

/** The label saved with a record that links scenes: their numbers, in the order linked ("12, 14"). */
export function sceneLabelFor(ids: string[], scenes: ReadonlyMap<string, LinkableScene>): string {
  return ids.map((id) => scenes.get(id)?.scene_number).filter((n): n is number => n !== undefined).join(', ');
}

/**
 * What to show on a record's chip: the scene numbers of the links that resolve; when none does (a scene that was deleted, or
 * one in a script not loaded), the typed label. Nothing at all when the record names no scene.
 */
export function sceneChip(record: { scene_ids?: string[]; scene?: string; scenes?: string }, scenes: ReadonlyMap<string, LinkableScene>): string {
  const linked = sceneLabelFor(record.scene_ids ?? [], scenes);
  if (linked) return linked;
  return (record.scene ?? record.scenes ?? '').trim();
}

/** A character record names: the linked character's name when it resolves, else the typed label. */
export function characterName(record: { character_id?: string | null; character?: string }, characters: ReadonlyMap<string, { name: string }>): string {
  const linked = record.character_id ? characters.get(record.character_id)?.name : undefined;
  return linked ?? (record.character ?? '').trim();
}

/** What the role tools that link scenes are called where their records are counted. */
export const RECORD_KIND_LABEL: Record<string, string> = {
  cameraReports: 'Camera reports', soundReports: 'Sound reports', scriptNotes: 'Script notes', directorNotes: 'Director notes',
  vfxShots: 'VFX shots', costumes: 'Costumes', makeup: 'Makeup', stills: 'Stills', extras: 'Extras', editorial: 'Editorial handoff', rehearsals: 'Rehearsals', safety: 'Safety',
  risks: 'Risk register', cues: 'Music cues', spotting: 'Sound spotting',
};

export interface RecordLink { kind: string; scene_ids: string[] }
export interface KindCount { kind: string; label: string; count: number }

/** For each scene, how many records of each tool are linked to it (a scene with none is absent), tools in a fixed order. */
export function recordsByScene(links: ReadonlyArray<RecordLink>): Map<string, KindCount[]> {
  const counts = new Map<string, Map<string, number>>();
  for (const l of links) {
    for (const id of l.scene_ids) {
      const per = counts.get(id) ?? new Map<string, number>();
      per.set(l.kind, (per.get(l.kind) ?? 0) + 1);
      counts.set(id, per);
    }
  }
  const order = Object.keys(RECORD_KIND_LABEL);
  const out = new Map<string, KindCount[]>();
  for (const [id, per] of counts) {
    out.set(id, [...per.entries()]
      .sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99))
      .map(([kind, count]) => ({ kind, label: RECORD_KIND_LABEL[kind] ?? kind, count })));
  }
  return out;
}

/** The total across tools, for a chip. */
export function recordTotal(counts: ReadonlyArray<KindCount> | undefined): number {
  return (counts ?? []).reduce((n, c) => n + c.count, 0);
}

/**
 * The scenes (numbers) a record is for that its character is NOT in. A report, never a change: a look planned for a scene the
 * character does not appear in is worth a second look. Only linked scenes and a known character are judged; a scene that
 * names no cast at all is not judged either (nothing says who is in it yet).
 */
export function scenesWithoutCharacter(
  record: { scene_ids?: string[]; character_id?: string | null; character?: string },
  scenes: ReadonlyMap<string, LinkableScene>,
  characters: ReadonlyMap<string, { name: string }>,
  castOf: (sceneId: string) => string[],
): number[] {
  const name = record.character_id ? characters.get(record.character_id)?.name : undefined;
  if (!name) return [];
  const key = name.trim().toUpperCase();
  const out: number[] = [];
  for (const id of record.scene_ids ?? []) {
    const scene = scenes.get(id);
    if (!scene) continue;
    const cast = castOf(id);
    if (cast.length === 0) continue;
    if (!cast.includes(key)) out.push(scene.scene_number);
  }
  return out;
}

// ── Places, people, shoot days, vendors and budget lines ─────────────────────────────────────────────────────────────────
// The same rule as scenes: a record links to the real row (`location_id`, `person_id`, `shoot_day_id`, `vendor_id`,
// `budget_item_id`) and keeps the typed text as its label. The link wins when it resolves; a cleared link falls back to the label.

/** One thing a record can link to, as a picker lists it. */
export interface LinkOption { id: string; label: string; hint?: string }

/** The name a record shows for a link: the linked row's label when it resolves, else the typed text. */
export function linkedName(id: string | null | undefined, text: unknown, options: ReadonlyMap<string, LinkOption>): string {
  const linked = id ? options.get(id)?.label : undefined;
  return linked ?? (typeof text === 'string' ? text.trim() : '');
}

const norm = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * The one option typed text names (ignoring case and spacing), or null when none or several do. Lets a person who types a name
 * that already exists get the link without choosing it, and never guesses between two.
 */
export function matchOption(text: string, options: ReadonlyArray<LinkOption>): LinkOption | null {
  const key = norm(text);
  if (!key) return null;
  const hits = options.filter((o) => norm(o.label) === key);
  return hits.length === 1 ? hits[0] : null;
}

/** "Day 3 · Jan 10": how a shoot day is named in a picker and on a record (the date only when it is set). */
export function shootDayLabel(day: { day_number: number; shoot_date: string | null }): string {
  if (!day.shoot_date) return `Day ${day.day_number}`;
  const d = new Date(`${day.shoot_date}T12:00:00`);
  const when = Number.isNaN(d.getTime()) ? day.shoot_date : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `Day ${day.day_number} · ${when}`;
}

/** The shoot day a date falls on, when exactly one day of the schedule has that date. */
export function shootDayOn(date: string, days: ReadonlyArray<{ id: string; shoot_date: string | null }>): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const hits = days.filter((d) => d.shoot_date === date);
  return hits.length === 1 ? hits[0].id : null;
}

/** What the tools are called where a place, a person or a day counts the records that name it. */
export const LINKED_KIND_LABEL: Record<string, string> = {
  ...RECORD_KIND_LABEL,
  scouts: 'Scouts', permits: 'Permits', gear: 'Gear', purchaseOrders: 'Purchase orders', mediaOffloads: 'Media offloads',
  wraps: 'Wrap reports', comms: 'Comms', claims: 'Claims',
};

/** For each linked row (a place, a person, a day…), how many records of each tool name it; tools in a fixed order. */
export function recordsByTarget<C extends string>(rows: ReadonlyArray<{ kind: string } & { [K in C]?: string | null }>, column: C): Map<string, KindCount[]> {
  const counts = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const id = r[column];
    if (!id) continue;
    const per = counts.get(id) ?? new Map<string, number>();
    per.set(r.kind, (per.get(r.kind) ?? 0) + 1);
    counts.set(id, per);
  }
  const order = Object.keys(LINKED_KIND_LABEL);
  const out = new Map<string, KindCount[]>();
  for (const [id, per] of counts) {
    out.set(id, [...per.entries()]
      .sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99))
      .map(([kind, count]) => ({ kind, label: LINKED_KIND_LABEL[kind] ?? kind, count })));
  }
  return out;
}

/** An open casting call, as a character's card and the call sheet link to it. */
export interface CastingCallLink { id: string; title: string }

/** The open casting calls by the character each is for; a call for no character is left out. */
export function castingCallsByCharacter(rows: ReadonlyArray<{ id: string; title: string; character_id: string | null }>): Map<string, CastingCallLink[]> {
  const out = new Map<string, CastingCallLink[]>();
  for (const r of rows) {
    if (!r.character_id) continue;
    out.set(r.character_id, [...(out.get(r.character_id) ?? []), { id: r.id, title: r.title }]);
  }
  return out;
}

/**
 * How many budget lines are for a scene: the lines that link it by id, and, for a line that links no scene, the older reading
 * of its text ("Scene 12" in its description or category). A line that links a scene is never counted by its text.
 */
export function budgetLinesForScene(
  lines: ReadonlyArray<{ scene_id?: string | null; description?: string | null; category?: string | null }>,
  scene: { id: string; scene_number: number; scene_label?: string | null },
): number {
  const label = scene.scene_label?.trim() || String(scene.scene_number);
  const names = (t: string | null | undefined) => (t ?? '').includes(`scene ${label}`) || (t ?? '').includes(`Scene ${label}`);
  return lines.filter((b) => (b.scene_id ? b.scene_id === scene.id : names(b.description) || names(b.category))).length;
}
