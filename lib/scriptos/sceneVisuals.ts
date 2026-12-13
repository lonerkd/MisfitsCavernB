import type { ScriptLine } from '@/lib/scriptos/types';

export const CARD_COLORS = ['#e8431a', '#0099ff', '#00cc66', '#ff6b9d', '#ffd43b', '#a855f7', '#f97316', '#06b6d4'];

export function getSceneType(scene: ScriptLine) {
  const u = scene.text.toUpperCase();
  return {
    isInt:   u.startsWith('INT'),
    isExt:   u.startsWith('EXT'),
    isDay:   u.includes('DAY')   || u.includes('MORNING') || u.includes('AFTERNOON'),
    isNight: u.includes('NIGHT') || u.includes('DUSK')    || u.includes('DAWN'),
  };
}

export function sceneTypeColor(scene: ScriptLine): string {
  const { isInt, isExt, isDay, isNight } = getSceneType(scene);
  if (isInt  && isDay)   return '#6366f1';
  if (isInt  && isNight) return '#9194f6';
  if (isExt  && isDay)   return '#d97706';
  if (isExt  && isNight) return '#92400e';
  if (isInt)             return '#7c3aed';
  if (isExt)             return '#b45309';
  return '#4b5563';
}

/**
 * A scene heading said in words for the story map: the place, "Int", "Ext" or "Int/Ext", and the time as the
 * heading writes it ("Night", "Continuous"), in place of the old I/E and D/N codes ("E/N", "I/?").
 */
export function sceneCardLabel(text: string): { place: string; setting: string | null; time: string | null } {
  let rest = text.trim().replace(/^\d+[A-Z]?\s+/, '');
  let setting: string | null = null;
  const lead = rest.match(/^(INT\.?\s*\/\s*EXT\.?|EXT\.?\s*\/\s*INT\.?|I\/E\.?|INT\.?|EXT\.?|EST\.?)\s+/i);
  if (lead) {
    const k = lead[1].toUpperCase();
    setting = k.includes('/') ? 'Int/Ext' : k.startsWith('INT') ? 'Int' : k.startsWith('EXT') ? 'Ext' : 'Establishing';
    rest = rest.slice(lead[0].length);
  }
  let time: string | null = null;
  const tail = rest.match(/\s+[-–—]\s+([^-–—]+)$/);
  if (tail) {
    const t = tail[1].trim().replace(/\s+\d+[A-Z]?$/, '');
    if (t) time = t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
    rest = rest.slice(0, tail.index);
  }
  return { place: rest.trim() || text.trim(), setting, time };
}

/** The people in a scene once each: "MAYA" and "MAYA (V.O.)" are one person on the card. */
export function uniqueSpeakers(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of names) {
    const name = n.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s*\^$/, '').trim();
    if (!name || seen.has(name.toUpperCase())) continue;
    seen.add(name.toUpperCase());
    out.push(name);
  }
  return out;
}
