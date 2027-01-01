// The world's plain-text basics (4.11, owner: yes to the recommendation, no weather or season). Kept on the project's
// settings (owner-only write, like the world itself), so no table changes: one short free-text note per question.

export const WORLD_BASICS = [
  { key: 'period', label: 'Time period', hint: 'When is this set? A year, an era, “a few years after the flood”.' },
  { key: 'technology', label: 'Technology level', hint: 'What people can make and do: horses, steam, phones, starships.' },
  { key: 'magic', label: 'Magic system', hint: 'What magic is, what it costs, who can use it. Leave empty if there is none.' },
  { key: 'currency', label: 'Currency and trade', hint: 'What people pay with and what things are worth.' },
  { key: 'culture', label: 'Culture and language', hint: 'Customs, beliefs, how people speak, what they would never say.' },
] as const;

export type WorldBasicKey = (typeof WORLD_BASICS)[number]['key'];
export type WorldBasics = Partial<Record<WorldBasicKey, string>>;

/** The basics a project's settings hold: only the known keys, only text. */
export function readBasics(settings: { worldBasics?: unknown } | null | undefined): WorldBasics {
  const raw = settings?.worldBasics;
  const out: WorldBasics = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const { key } of WORLD_BASICS) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === 'string' && v.trim()) out[key] = v;
  }
  return out;
}

/** The basics with one answer changed; an empty answer is removed, so the settings never hold blanks. */
export function withBasic(basics: WorldBasics, key: WorldBasicKey, text: string): WorldBasics {
  const next = { ...basics };
  if (text.trim()) next[key] = text; else delete next[key];
  return next;
}
