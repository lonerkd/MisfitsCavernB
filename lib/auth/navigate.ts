// Leaving the sign-in page (or the provider callback) once a session exists.
//
// A client-side navigation can stall right after a sign-in: the router may hold
// a copy of the destination made while the person was signed out (a prefetch,
// or an earlier visit that the gate answered with a redirect to /auth), and
// replaying that copy leaves them on the sign-in page, signed in, going
// nowhere. So the soft navigation goes first, and if the page is still the one
// that started it a moment later, a full page load takes them there: it always
// asks the server again, with the new session's cookies.

type Router = { replace: (href: string) => void; refresh?: () => void };

export const HARD_NAVIGATION_AFTER_MS = 2500;

export function leaveAfterAuth(
  router: Router,
  target: string,
  opts: { win?: Pick<Window, 'location' | 'setTimeout'>; afterMs?: number } = {},
): () => void {
  const win = opts.win ?? window;
  const from = win.location.pathname;
  // Drop anything the router kept from before the session existed.
  try { router.refresh?.(); } catch { /* a refresh is best-effort */ }
  router.replace(target);
  const timer = win.setTimeout(() => {
    if (win.location.pathname === from) win.location.replace(target);
  }, opts.afterMs ?? HARD_NAVIGATION_AFTER_MS);
  return () => clearTimeout(timer as unknown as number);
}
