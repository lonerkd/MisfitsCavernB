// The commands last run from the search palette (wishlist 4.7: command history and repeat). A convenience of this device, so
// localStorage: when it cannot be read or written the palette simply has no Recent group. Only ids are kept: a command is
// offered again only if the palette still has it.

const KEY = 'mc_recent_commands';
export const RECENT_LIMIT = 5;
/** Never offered again from the top of the list, where a stray Enter would run it. */
const NEVER = new Set(['act-signout']);
/** Database search results exist only for the words that found them. */
const remembers = (id: string) => !NEVER.has(id) && !id.startsWith('hit-') && !id.startsWith('kb-');

export function readRecent(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && remembers(x)).slice(0, RECENT_LIMIT) : [];
  } catch { return []; }
}

export function rememberCommand(id: string): void {
  if (!remembers(id)) return;
  try { localStorage.setItem(KEY, JSON.stringify([id, ...readRecent().filter((x) => x !== id)].slice(0, RECENT_LIMIT))); } catch { /* storage unavailable */ }
}

/** The list for an empty search: the recent ones first (newest first), then everything else, none twice. */
export function withRecent<T extends { id: string; group: string }>(commands: T[], recent: string[]): T[] {
  const byId = new Map(commands.map((c) => [c.id, c]));
  const first = recent.flatMap((id) => { const c = byId.get(id); return c ? [{ ...c, group: 'Recent' }] : []; });
  const shown = new Set(first.map((c) => c.id));
  return [...first, ...commands.filter((c) => !shown.has(c.id))];
}
