// The number on the installed app's icon (BACKLOG 3.13). iOS 16.4+ shows it on the Home Screen for an installed
// web app, Chrome and Edge on an installed app's icon; a browser tab has no icon to badge, so it does nothing there.
// The service worker sets it when a push arrives while the app is closed (public/sw.js, from the push's `badge`);
// the open app keeps it equal to the bell's unread count, so reading a notification clears it.

/** The parts of `navigator` the Badging API adds; absent where it is not supported. */
export interface BadgeHost {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

/** What to show for a count: a whole number, nothing below zero. Zero means no badge. */
export function badgeCount(unread: number): number {
  return Number.isFinite(unread) ? Math.max(0, Math.floor(unread)) : 0;
}

/** Shows `unread` on the app's icon, or clears it at zero. Returns whether the device took it (false where it is not supported
 *  or the call was refused, which happens outside an installed app or without notification permission: never an error to tell). */
export async function syncAppBadge(unread: number, host: BadgeHost | undefined = typeof navigator === 'undefined' ? undefined : (navigator as BadgeHost)): Promise<boolean> {
  if (!host?.setAppBadge || !host.clearAppBadge) return false;
  const n = badgeCount(unread);
  try {
    if (n > 0) await host.setAppBadge(n);
    else await host.clearAppBadge();
    return true;
  } catch {
    return false;
  }
}
