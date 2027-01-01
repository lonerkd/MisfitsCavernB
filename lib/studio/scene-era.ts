// A scene's era: the calendar years its heading names and the layer of a story told in layers (scenes.years, scenes.story_layer).
// Pure: the label a card shows, the choices a filter offers, and the two orders a list can take.

export interface EraScene {
  id: string;
  scene_number: number;
  ordinal?: number | null;
  years?: number[] | null;
  story_layer?: string | null;
}

/** "1964", "1962 to 1964", with the layer after a dot; empty when the scene names neither. */
export function eraLabel(s: Pick<EraScene, 'years' | 'story_layer'>): string {
  const years = (s.years ?? []).filter((y) => Number.isFinite(y));
  const span = years.length === 0 ? '' : years.length === 1 ? String(years[0]) : `${Math.min(...years)} to ${Math.max(...years)}`;
  return [span, s.story_layer?.trim() || ''].filter(Boolean).join(' · ');
}

/** What a filter can pick: every year named and every layer, each with how many scenes carry it. */
export function eraChoices(scenes: EraScene[]): Array<{ key: string; label: string; count: number }> {
  const years = new Map<number, number>();
  const layers = new Map<string, number>();
  for (const s of scenes) {
    for (const y of new Set(s.years ?? [])) years.set(y, (years.get(y) ?? 0) + 1);
    const l = s.story_layer?.trim();
    if (l) layers.set(l, (layers.get(l) ?? 0) + 1);
  }
  return [
    ...[...years].sort((a, b) => a[0] - b[0]).map(([y, count]) => ({ key: `y:${y}`, label: String(y), count })),
    ...[...layers].sort((a, b) => a[0].localeCompare(b[0])).map(([l, count]) => ({ key: `l:${l}`, label: l, count })),
  ];
}

export function matchesEra(s: EraScene, key: string): boolean {
  if (!key) return true;
  if (key === 'none') return (s.years ?? []).length === 0 && !s.story_layer?.trim();
  if (key.startsWith('y:')) return (s.years ?? []).includes(Number(key.slice(2)));
  if (key.startsWith('l:')) return (s.story_layer?.trim() ?? '') === key.slice(2);
  return true;
}

/** Earliest year first; a scene with no year goes last, in script order among themselves. */
export function sortByEra<T extends EraScene>(scenes: T[]): T[] {
  const first = (s: EraScene) => ((s.years ?? []).length ? Math.min(...(s.years as number[])) : Infinity);
  return [...scenes].sort((a, b) => {
    const fa = first(a);
    const fb = first(b);
    if (fa !== fb) return fa === Infinity ? 1 : fb === Infinity ? -1 : fa - fb;
    return (a.ordinal ?? a.scene_number) - (b.ordinal ?? b.scene_number);
  });
}
