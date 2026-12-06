// A saved copy of each live list, per account, so a Studio view can open without signal (BACKLOG 4.13: On set kept its own
// snapshot; every other view came up empty). The copy is only a way to read when the network fails: writes still go to the
// database and say so when they cannot. Never throws (a full or blocked storage just means no copy).

const PREFIX = 'mc.live.';
/** A list larger than this is not kept: localStorage is small and shared with everything else on the device. */
export const MAX_COPY_BYTES = 300_000;

export interface Copy<T> { rows: T[]; savedAt: string }

export const copyKey = (user: string, table: string, scope: string) => `${PREFIX}${user}.${table}.${scope}`;

function store(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function saveCopy<T>(user: string, table: string, scope: string, rows: T[], now: Date = new Date()): boolean {
  const s = store();
  if (!s) return false;
  try {
    const text = JSON.stringify({ rows, savedAt: now.toISOString() });
    if (text.length > MAX_COPY_BYTES) { s.removeItem(copyKey(user, table, scope)); return false; }
    s.setItem(copyKey(user, table, scope), text);
    return true;
  } catch { return false; }
}

export function loadCopy<T>(user: string, table: string, scope: string): Copy<T> | null {
  const s = store();
  if (!s) return null;
  try {
    const raw = s.getItem(copyKey(user, table, scope));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Copy<T>>;
    return Array.isArray(v.rows) && typeof v.savedAt === 'string' ? { rows: v.rows, savedAt: v.savedAt } : null;
  } catch { return null; }
}

/** Drops every copy this device holds for an account (on sign-out). */
export function forgetCopies(user: string): void {
  const s = store();
  if (!s) return;
  try {
    const mine = `${PREFIX}${user}.`;
    for (let i = s.length - 1; i >= 0; i--) {
      const k = s.key(i);
      if (k && k.startsWith(mine)) s.removeItem(k);
    }
  } catch { /* ignore */ }
}
