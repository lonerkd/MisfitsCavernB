import type { ScriptLine } from '@/lib/scriptos/types';
import { readHeading } from '@/lib/scriptos/heading';

export const CARD_COLORS = ['#e8431a', '#0099ff', '#00cc66', '#ff6b9d', '#ffd43b', '#a855f7', '#f97316', '#06b6d4'];

// Day/night is read from the heading's own "when" parts (lib/scriptos/heading),
// never by substring: "DAY" inside another word is not a time of day, and
// EVENING / SUNSET / CONTINUOUS are real heading tails, not "?".
const DAY_TIMES = new Set(['DAY', 'MORNING', 'EARLY MORNING', 'AFTERNOON', 'NOON', 'SUNRISE', 'MAGIC HOUR']);
const NIGHT_TIMES = new Set(['NIGHT', 'LATE NIGHT', 'EVENING', 'DUSK', 'DAWN', 'SUNSET', 'MIDNIGHT', 'TWILIGHT']);

/** The raw time-of-day words a heading carries ("EVENING", "CONTINUOUS"), or null. */
export function sceneTimeWord(scene: ScriptLine): string | null {
  const body = scene.text.replace(/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s*/i, '');
  const heading = readHeading(body);
  const tail = body.toUpperCase();
  for (const t of [...DAY_TIMES, ...NIGHT_TIMES].sort((a, b) => b.length - a.length)) {
    if (new RegExp(`(^|[\\s\\-–—,.(])${t.replace(/ /g, '\\s+')}($|[\\s\\-–—,)])`).test(tail)) return t;
  }
  if (heading.marker) return heading.marker.split(',')[0].trim();
  return null;
}

export function getSceneType(scene: ScriptLine) {
  const u = scene.text.toUpperCase().trimStart();
  const time = sceneTimeWord(scene);
  return {
    isInt: u.startsWith('INT') || u.startsWith('I/E'),
    isExt: u.startsWith('EXT') || u.startsWith('I/E'),
    isDay: !!time && DAY_TIMES.has(time),
    isNight: !!time && NIGHT_TIMES.has(time),
  };
}

/**
 * Every scene's type with continuity inherited: a CONTINUOUS / SAME / LATER
 * scene takes the previous scene's day/night (that is what the word means),
 * so a long script never renders a column of "?".
 */
export function sceneTypes(scenes: ScriptLine[]) {
  let prev: { isDay: boolean; isNight: boolean } | null = null;
  return scenes.map((scene) => {
    const t = getSceneType(scene);
    if (!t.isDay && !t.isNight && prev) return { ...t, isDay: prev.isDay, isNight: prev.isNight };
    if (t.isDay || t.isNight) prev = { isDay: t.isDay, isNight: t.isNight };
    return t;
  });
}

/** "INT · NIGHT" in words — never a cipher, never "?": an unknown time shows its raw tail or nothing. */
export function sceneTypeLabel(scene: ScriptLine, resolved?: { isInt: boolean; isExt: boolean; isDay: boolean; isNight: boolean }): string {
  const t = resolved ?? getSceneType(scene);
  const where = t.isInt && t.isExt ? 'INT/EXT' : t.isInt ? 'INT' : t.isExt ? 'EXT' : '';
  const when = t.isDay ? 'DAY' : t.isNight ? 'NIGHT' : (sceneTimeWord(scene) ?? '');
  return [where, when].filter(Boolean).join(' · ');
}

/** The location with its qualifier kept ("HOTEL SERVICE STREET - REAR ENTRANCE"), time tail removed. */
export function sceneLocation(scene: ScriptLine): string {
  const body = scene.text.replace(/^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)\s*/i, '');
  return readHeading(body).location || body.trim();
}

export function sceneTypeColor(scene: ScriptLine): string {
  const { isInt, isExt, isDay, isNight } = getSceneType(scene);
  if (isInt && isDay) return '#6366f1';
  if (isInt && isNight) return '#9194f6';
  if (isExt && isDay) return '#d97706';
  if (isExt && isNight) return '#92400e';
  if (isInt) return '#7c3aed';
  if (isExt) return '#b45309';
  return '#4b5563';
}
