import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

// Supabase's client repeats SIGNED_IN for the session a page already has: once as the page loads (after INITIAL_SESSION) and
// again whenever the tab comes back into view. Treated as a fresh sign-in, every page load read the account, its settings and
// its preferences a second time and wrote a "Signed in" row to the audit log. These two helpers tell a real change apart.

/**
 * A filter for one onAuthStateChange subscriber: true only when the signed-in account changed (a sign-in on this page, a
 * switch to another account, a sign-out). Each subscriber gets its own INITIAL_SESSION first, which sets the starting point,
 * so it needs its own filter.
 */
export function accountChangeFilter(): (event: AuthChangeEvent, session: Session | null) => boolean {
  let last: string | null | undefined;
  return (event, session) => {
    const uid = session?.user?.id ?? null;
    if (event === 'INITIAL_SESSION') { last = uid; return false; }
    if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT') return false;
    const changed = uid !== last;
    last = uid;
    return changed;
  };
}

const LOGGED_KEY = 'mc:login-logged';

/**
 * Whether this session's sign-in still needs its audit row: true once per real sign-in (a new `last_sign_in_at`), whether
 * it happened on this page (a password) or on the way in (Google redirects back with the session already made), and never
 * again for the same sign-in on later page loads. Marks it as logged when it answers true.
 */
export function signInNeedsLog(session: Session | null, store: Pick<Storage, 'getItem' | 'setItem'> | null = typeof window === 'undefined' ? null : window.localStorage): boolean {
  const user = session?.user;
  const at = user?.last_sign_in_at;
  if (!user || !at) return false;
  const mark = `${user.id}:${at}`;
  try {
    if (store?.getItem(LOGGED_KEY) === mark) return false;
    store?.setItem(LOGGED_KEY, mark);
  } catch { /* private mode: log it; a repeat now and then beats a lost sign-in */ }
  return true;
}
