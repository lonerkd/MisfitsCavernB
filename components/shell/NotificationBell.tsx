'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { useRouter, usePathname } from 'next/navigation';
import { Bell, Check, X } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Notification, fetchNotifications, markRead, markAllRead, deleteNotification, getNotificationPrefs, notificationWanted } from '@/lib/supabase/notifications';
import { isAlwaysOn } from '@/lib/notifications/prefs';
import { useToast } from '@/components/ui/Toast';
import { Skeleton } from '@/components/ui/Skeleton';
import { awaitOSUser } from '@/lib/os';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { useIslandPopover } from '@/lib/island/popover';
import { useIslandSurface } from '@/lib/island/useIslandSurface';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import { deliveryNote } from '@/lib/notifications/delivery';
import { holdNotice } from '@/lib/island/noticeActivity';
import { IconButton } from '@/components/ui/IconButton';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Button } from '@/components/ui/Button';

const MuteProjectButton = lazyPanel(() => import('./MuteProjectButton').then((m) => m.default));

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export default function NotificationBell({ placement = 'up' }: { placement?: 'up' | 'down' }) {
  const router = useRouter();
  const pathname = usePathname();
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<Notification[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  // Read by the live subscription: whether the list is open now, and the open that a press in the list runs (set below).
  const openRef = useRef(false);
  const openItemRef = useRef<((n: Notification) => void) | null>(null);
  const [hovered, setHovered] = useState(false);
  const [whyOpen, setWhyOpen] = useState<string | null>(null);
  // "Why this?" text is loaded when first asked for: its words for every kind stay out of the bundle every page loads.
  const [whyText, setWhyText] = useState<string | null>(null);
  const toggleWhy = (e: React.MouseEvent, n: Notification) => {
    e.stopPropagation();
    if (whyOpen === n.id) { setWhyOpen(null); return; }
    setWhyOpen(n.id);
    setWhyText(null);
    import('@/lib/notifications/why').then(
      (m) => setWhyText(m.whyThis(n.type)),
      () => setWhyText('Could not load why this was sent. Try again.'),
    );
  };
  const { rootRef, buttonRef } = useIslandPopover<HTMLDivElement>('notifications', open, () => setOpen(false));
  // The bell lives in two homes: the island (foot of the screen, panel rises) and the top bar (panel must
  // drop — it rose there too, off the top of the screen, until the owner caught it, Nov 26, 2026; the top
  // bar passes placement="down"). On a phone neither panel can hang off its button: the island's strip
  // wraps and the bell lands near an edge, and a 320px panel anchored there ran off the screen (the
  // owner's shots). There each spans the screen instead — the island's one floating just above the
  // island (--island-room is the island's own measure of the space over it), the top bar's just under it.
  const landscape = useMediaQuery('(pointer: coarse) and (max-height: 500px)');
  // At 900px and under the deck's strip scrolls sideways and would clip a button-anchored panel.
  const narrowDeck = useMediaQuery('(max-width: 900px)');
  const compact = useIslandSurface() === 'compact-dock' || landscape || narrowDeck;
  const panelFit: React.CSSProperties = compact
    ? placement === 'up'
      ? { position: 'fixed', left: 12, right: 12, bottom: 'calc(100dvh - var(--island-room, 70dvh) - 14px)', width: 'auto', maxWidth: 'none' }
      : { position: 'fixed', left: 12, right: 12, top: 'calc(58px + var(--mc-safe-top))', width: 'auto', maxWidth: 'none' }
    : placement === 'up'
      ? { position: 'absolute', bottom: '100%', right: 0, marginBottom: 12, width: 320, maxWidth: 'calc(100vw - 24px)' }
      : { position: 'absolute', top: '100%', right: 0, marginTop: 12, width: 320, maxWidth: 'calc(100vw - 24px)' };
  const rise = placement === 'up' ? 10 : -10;

  const unread = items.filter(n => !n.read).length;
  // The badge's own text is part of the button's name (WCAG 2.5.3 Label in Name): "Notifications, 3 unread", "Notifications, 9+ unread".
  const bellLabel = unread > 0 ? `Notifications, ${unread > 9 ? '9+' : unread} unread` : 'Notifications';

  const load = useCallback(async (uid: string) => {
    try { setItems(await fetchNotifications(uid)); setLoadFailed(false); setLoadedOnce(true); }
    catch (e) { console.error('Could not load notifications:', e); setLoadFailed(true); }
  }, []);

  useEffect(() => {
    awaitOSUser().then((user) => {
      if (!user) return;
      setUserId(user.id);
      load(user.id);
    });
  }, [load]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notif-${userId}-${Math.random().toString(36).substring(2, 9)}`, { config: { private: true } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
        const n = payload.new as Notification;
        // The person's own switches, read now (they may have just changed): without them a switched-off kind still arrived live,
        // and one switched on that is off by default never did.
        // It also shows on the island for a few seconds, with Open and Dismiss (4.1), unless the bell's list is already open.
        const show = () => {
          setItems(prev => [n, ...prev.filter(x => x.id !== n.id)].slice(0, 30));
          if (!openRef.current) holdNotice(n, () => openItemRef.current?.(n));
        };
        getNotificationPrefs(userId).then((prefs) => { if (notificationWanted(n, prefs)) show(); }, () => { if (notificationWanted(n)) show(); });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  // The installed app's icon carries the unread count (BACKLOG 3.13): reading here clears it on the Home Screen. Counted the
  // way a push counts it (every unread row, lib/pwa/badge.ts), not from this list of the newest 30, so the two never fight; read
  // again whenever the list's unread number moves. Only once the list has loaded, and never when the count cannot be read, so a
  // page that has not read anything yet never wipes a badge a push just set.
  useEffect(() => {
    if (!loadedOnce || !userId) return;
    let live = true;
    // Loaded on demand: the badge code stays out of the shell's first load (performance-budget.json).
    void import('@/lib/pwa/badge').then(async ({ syncAppBadge, unreadCount }) => {
      const n = await unreadCount(supabase, userId);
      if (live && n !== undefined) void syncAppBadge(n);
    });
    return () => { live = false; };
  }, [loadedOnce, userId, unread]);

  useOnChange(pathname, () => setOpen(false));

  const openItem = async (n: Notification) => {
    if (!n.read) {
      setItems(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x));
      if (await markRead(n.id)) {
        setItems(prev => prev.map(x => x.id === n.id ? { ...x, read: false } : x));
        toast('Could not mark that notification as read.', 'error');
      }
    }
    setOpen(false);
    if (n.link) router.push(n.link);
  };
  // The island's Open on a live notice runs the same open as a press in the list (marks it read, then goes to its place).
  useEffect(() => { openItemRef.current = openItem; });
  useEffect(() => { openRef.current = open; }, [open]);

  // Mute the project a notification is about (3.53): its notifications leave the bell now and stop reaching the phone, except the
  // kinds that are always on. Settings › Notifications lists muted projects and brings one back.
  const projectMuted = (projectId: string) => {
    setWhyOpen(null);
    setItems(prev => prev.filter(x => x.project_id !== projectId || isAlwaysOn(x.type)));
  };

  const clearOne = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const gone = items.find(x => x.id === id);
    setItems(prev => prev.filter(x => x.id !== id));
    if (await deleteNotification(id)) {
      if (gone) setItems(prev => [...prev.filter(x => x.id !== id), gone].sort((a, b) => b.created_at.localeCompare(a.created_at)));
      toast('Could not dismiss that notification.', 'error');
    }
  };

  const allRead = async () => {
    if (!userId) return;
    const unreadIds = new Set(items.filter(x => !x.read).map(x => x.id));
    setItems(prev => prev.map(x => ({ ...x, read: true })));
    if (await markAllRead(userId)) {
      setItems(prev => prev.map(x => unreadIds.has(x.id) ? { ...x, read: false } : x));
      toast('Could not mark them all as read.', 'error');
    }
  };

  if (!userId || pathname === '/auth' || pathname === '/login') return null;

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <m.button
        ref={buttonRef}
        onClick={() => setOpen(o => !o)}
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        whileHover={{ scale: 1.18, y: -6 }}
        whileTap={{ scale: 0.93 }}
        transition={{ type: 'spring', stiffness: 500, damping: 26 }}
        title={bellLabel}
        aria-label={bellLabel}
        aria-expanded={open}
        style={{
          width: 46, height: 46, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: open ? 'rgba(var(--accent-rgb), 0.10)' : hovered ? 'rgba(var(--ink-rgb), 0.06)' : 'transparent', border: 'none', cursor: 'pointer',
          color: open ? 'var(--accent)' : hovered ? 'rgba(var(--fg-rgb), 0.7)' : 'rgba(var(--fg-rgb), 0.3)', transition: 'background var(--dur), color var(--dur)', position: 'relative',
        }}
      >
        <Bell size={20} strokeWidth={1.5} />
        {unread > 0 && (
          <span data-badge style={{ position: 'absolute', top: 8, right: 8, minWidth: 15, height: 15, padding: '0 4px', borderRadius: 9999, background: 'var(--accent)', color: 'var(--on-accent)', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', boxShadow: '0 0 8px rgba(var(--accent-rgb), 0.6)' }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </m.button>

      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0, y: rise, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: rise, scale: 0.95 }}
            transition={{ duration: DUR.base, ease: EASE_EXPO }}
            className="notif-panel"
            data-island-popover="notifications"
            style={{ ...panelFit, maxHeight: 'min(380px, var(--island-room, 70dvh))', borderRadius: 14, overflow: 'hidden', zIndex: 20 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--hairline)' }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)' }}>
                Notifications{unread > 0 ? ` · ${unread} new` : ''}
              </span>
              {unread > 0 && (
                <Button variant="bare" onClick={allRead} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'transparent', border: 'none', color: 'var(--fg-dim)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer' }}>
                  <Check size={12} /> MARK ALL
                </Button>
              )}
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
              {loadFailed && (
                <div role="alert" style={{ padding: '14px 16px', textAlign: 'center', color: 'var(--fg-dim)', fontSize: 12 }}>
                  Could not load your notifications.{' '}
                  <Button variant="bare" type="button" onClick={() => void load(userId)} style={{ background: 'none', border: 'none', color: 'var(--fg)', textDecoration: 'underline', cursor: 'pointer', fontSize: 12 }}>Try again</Button>
                </div>
              )}
              {items.length === 0 ? (loadFailed ? null : (
                <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--fg-dim)', fontSize: 12, fontFamily: 'var(--mono)' }}>
                  <Bell size={20} style={{ opacity: 0.3, marginBottom: 8 }} /><br />You&apos;re all caught up.
                </div>
              )) : items.map(n => (
                <div
                  key={n.id}
                  onClick={() => openItem(n)}
                  style={{ display: 'flex', gap: 10, padding: '11px 14px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)', cursor: n.link ? 'pointer' : 'default', background: n.read ? 'transparent' : 'rgba(var(--accent-rgb), 0.05)', position: 'relative' }}
                >
                  {!n.read && <span style={{ position: 'absolute', left: 5, top: 17, width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)' }} />}
                  <div style={{ flex: 1, minWidth: 0, paddingLeft: 6 }}>
                    <div style={{ fontSize: 12, color: 'var(--fg)', fontWeight: n.read ? 400 : 600 }}>{n.title}</div>
                    {n.body && <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 2, lineHeight: 1.4 }}>{n.body}</div>}
                    {deliveryNote(n) && <div data-testid="delivery-note" style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 3, fontStyle: 'italic' }}>{deliveryNote(n)}</div>}
                    <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4, fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)' }}>{timeAgo(n.created_at)}</div>
                    <Button variant="bare" type="button" aria-expanded={whyOpen === n.id} onClick={(e) => toggleWhy(e, n)} style={{ background: 'none', border: 'none', padding: '4px 0 0', color: 'var(--fg-dim)', fontSize: 11, textDecoration: 'underline', cursor: 'pointer' }}>Why this?</Button>
                    {whyOpen === n.id && <div data-testid="why-this" style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 3, lineHeight: 1.4 }}>{whyText ?? <Skeleton height={11} width="80%" radius="sm" label="Loading why this was sent" />}</div>}
                    {whyOpen === n.id && userId && n.project_id && !isAlwaysOn(n.type) && (
                      <MuteProjectButton userId={userId} projectId={n.project_id} onMuted={projectMuted} />
                    )}
                  </div>
                  <IconButton label="Dismiss" size="sm" onClick={(e) => clearOne(e, n.id)}>
                    <X size={14} />
                  </IconButton>
                </div>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
