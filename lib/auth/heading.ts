export type AuthMode = 'signin' | 'signup' | 'forgot';

/**
 * The auth page's h1 follows the mode, so each of its three views has its own
 * title. Sign-up's is the owner's call, twice over: on Nov 26, 2026 he crossed
 * out JOIN THE and wrote WELCOME beside it; on Dec 3, 2026 he took the lower
 * line away too — sign-up just says WELCOME now. (The small "Join the cavern."
 * line under the heading stays; only the big CAVERN line went.)
 */
export function authHeading(mode: AuthMode): string[] {
  return mode === 'signin' ? ['WELCOME', 'BACK'] : mode === 'signup' ? ['WELCOME'] : ['RESET', 'PASSWORD'];
}
