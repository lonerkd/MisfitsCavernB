'use client';

// The island on a phone (design-language.md). One pill at the foot, where the
// tab bar was: where you are (the project, the page, an unread dot) and, beside
// it, Capture — the one thing people do on set, kept a single tap away. The
// pill opens a sheet in the deck's order (owner, 2026-12-13): Home, Projects,
// search, every tool in workflow order, then Updates, Profile, Sound and
// Settings — whatever the page in view offers ("On this page") first, and
// the project to work on last, so
// nothing on the desk is out of reach. Phone widths only (CSS); the pill
// slides away while typing so the keyboard gets the room.

import { isTypable } from '@/components/phone/PhoneKeyboard';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sun, FolderOpen, Search, MessageSquare, X, FileText, LayoutGrid, Briefcase, Users, Film, Music,
  User, Settings, Bell, Plus, ChevronLeft, type LucideIcon,
} from 'lucide-react';
import { useProject, useSession } from '@/lib/os';
import { useSwitchProject } from '@/lib/os/project-switch';
import { usePill } from '@/lib/os/PillContext';
import { islandRoute } from '@/lib/island/routes';
import { followBack, useBackPlan } from '@/lib/island/useBackPlan';
import { ON_SET_HREF } from '@/lib/island/onset';
import { useOnSet } from '@/lib/island/useOnSet';
import { priorityOf, useActivities } from '@/lib/island/activities';
import { CAPTURE_OPEN_EVENT } from '@/lib/pocket/recorder';
import { useIslandCondition } from '@/lib/island/useIslandCondition';
import { getLoungeUnread } from '@/lib/supabase/messages';
import { readable } from '@/lib/util/color';
import { CaptureSheet, fromShare, useOutbox, type CaptureStart } from './Capture';
import m from './mobile.module.css';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { useLocationSearch } from '@/lib/hooks/useSearchParam';
import { useIslandSurface } from '@/lib/island/useIslandSurface';
import { barAside, keyboardSeen, usePhoneLayout, type BarAside } from '@/lib/os/usePhone';
import { shouldDismiss } from './sheetDrag';
import { lockScroll } from '@/lib/ui/scrollLock';
import { focusDialogOnOpen } from '@/lib/ui/dialogFocus';
import { IconButton } from '@/components/ui/IconButton';

// Workflow order, then the personal tail in the deck's order:
// Notifications (Updates) · Profile · Sound · Settings, Settings last.
const TOOLS = [
  { href: '/editor', label: 'Script', icon: FileText },
  { href: '/studio', label: 'Studio', icon: LayoutGrid },
  { href: '/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/crew', label: 'Crew', icon: Users },
  { href: '/lounge', label: 'Lounge', icon: MessageSquare },
  { href: '/portfolio', label: 'Portfolio', icon: Film },
  { href: '/#updates', label: 'Updates', icon: Bell },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/studio?tab=library&section=sound', label: 'Sound', icon: Music },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const;

/** Pages that are the whole screen, or for people outside the suite. */
const hiddenOn = (path: string) => path === '/auth' || path === '/login' || path === '/privacy' || path === '/terms' || path === '/split' || path === '/showcase' || path.startsWith('/editor') || /^\/(shared|p|s|call)\//.test(path);

// The deck's left cluster: Home, then Projects (Search follows below).
// Lounge stands with the tools, where it stands on the deck.
const PLACES: { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean }[] = [
  { href: '/', label: 'Home', icon: Sun, match: (p) => p === '/' || p.startsWith('/community') || p.startsWith('/hub') },
  { href: '/projects', label: 'Projects', icon: FolderOpen, match: (p) => p.startsWith('/projects') || p.startsWith('/studio') || p.startsWith('/editor') },
];

/**
 * Which Tools tile is where you are. A tile can name a place inside a page
 * (Sound is Library § Sound, a query address): it is on only when the address
 * carries its params, and it outranks the plain page tile (Studio) beside it.
 * A hash tile (Updates) is never where you are.
 */
export function activeToolHref(tools: readonly { href: string }[], pathname: string, search: string): string | null {
  const here = new URLSearchParams(search);
  let best: string | null = null;
  let bestScore = -1;
  for (const { href } of tools) {
    if (href.includes('#')) continue;
    const [path, query = ''] = href.split('?');
    if (pathname !== path && !pathname.startsWith(`${path}/`)) continue;
    const want = new URLSearchParams(query);
    let score = 0;
    let ok = true;
    want.forEach((v, k) => { if (here.get(k) === v) score += 1; else ok = false; });
    if (ok && score > bestScore) { best = href; bestScore = score; }
  }
  return best;
}

function MoreSheet({ onClose, unread }: { onClose: () => void; unread: number }) {
  const pathname = usePathname();
  const search = useLocationSearch();
  const { projects, activeProject } = useProject();
  const switchProject = useSwitchProject();
  const { activeDescriptor } = usePill();
  const sheetRef = useRef<HTMLDivElement>(null);

  // Once, when the sheet opens: keyed to onClose (fresh on every render of the host) it pulled focus back to the
  // sheet whenever the bar re-rendered.
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    focusDialogOnOpen(sheetRef.current);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', esc);
    const unlock = lockScroll();
    return () => { window.removeEventListener('keydown', esc); unlock(); };
  }, []);

  const jumps = activeDescriptor?.jumps ?? [];
  const toggles = activeDescriptor?.toggles ?? [];
  const actions = activeDescriptor?.actions ?? [];

  // Swipe down on the handle or the title to put it away (a sheet that a swipe does not close feels stuck). Pointer events, so a finger
  // and a mouse behave the same; a press on a button inside (Close) is left to the button.
  const drag = useRef<{ y: number; t: number } | null>(null);
  const pull = (e: React.PointerEvent) => Math.max(0, e.clientY - (drag.current?.y ?? e.clientY));
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = { y: e.clientY, t: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (sheetRef.current) sheetRef.current.style.transition = 'none';
  };
  const onMove = (e: React.PointerEvent) => {
    if (drag.current && sheetRef.current) sheetRef.current.style.transform = `translateY(${pull(e)}px)`;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !sheetRef.current) return;
    if (shouldDismiss(Math.max(0, e.clientY - d.y), e.timeStamp - d.t)) { onClose(); return; }
    sheetRef.current.style.transition = 'transform 0.2s ease';
    sheetRef.current.style.transform = '';
  };

  return createPortal(
    <>
      <div className={m.scrim} onClick={onClose} aria-hidden />
      <div ref={sheetRef} className={m.sheet} role="dialog" aria-modal="true" aria-labelledby="mc-more-title" tabIndex={-1}>
        <div className={m.dragZone} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} data-testid="sheet-drag">
          <div className={m.grip} aria-hidden />
          <div className={m.sheetHead}>
            <h2 id="mc-more-title" className={m.sheetTitle}>Everything</h2>
            <IconButton label="Close" size="lg" tone="filled" onClick={onClose}><X size={18} aria-hidden /></IconButton>
          </div>
        </div>

        {(jumps.length > 0 || toggles.length > 0 || actions.length > 0) && (
          <>
            <p className={m.section}>{jumps.length > 0 && toggles.length === 0 && actions.length === 0 ? 'Next up' : 'On this page'}{activeDescriptor?.title ? ` · ${activeDescriptor.title}` : ''}</p>
            <div className={`${m.list} ${m.pageActions}`}>
              {toggles.map((t) => (
                <button key={t.id} type="button" className={`${m.row} ${m.pageAction}`} aria-pressed={t.active} onClick={() => t.onToggle()}>
                  <span>{t.label}</span><span className={t.active ? m.toggleOn : m.rowMeta}>{t.active ? 'On' : 'Off'}</span>
                </button>
              ))}
              {[...jumps, ...actions].map((a) => (
                <button key={a.id} type="button" className={m.row} onClick={() => { a.onClick(); onClose(); }}>{a.label}</button>
              ))}
            </div>
          </>
        )}

        <nav className={`${m.grid} ${m.places}`} aria-label="Places">
          {PLACES.map(({ href, label, icon: Icon, match }) => {
            const on = match(pathname);
            return (
              <Link key={href} href={href} prefetch={false} className={`${m.tile} ${on ? m.tileOn : ''}`} aria-current={on ? 'page' : undefined} onClick={onClose}>
                <Icon size={20} className={m.tileIcon} aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>

        <button type="button" className={m.row} onClick={() => { onClose(); window.dispatchEvent(new Event('mc-open-command-palette')); }}>
          <Search size={18} className={m.tileIcon} aria-hidden /> Search everything
        </button>

        <p className={m.section}>Tools</p>
        <nav className={m.grid} aria-label="Tools">
          {TOOLS.map(({ href, label, icon: Icon }) => {
            const on = href === activeToolHref(TOOLS, pathname, search);
            return (
              <Link key={href} href={href} prefetch={false} className={`${m.tile} ${on ? m.tileOn : ''}`} aria-current={on ? 'page' : undefined} onClick={onClose}>
                <Icon size={20} className={m.tileIcon} aria-hidden />
                {label}
                {label === 'Lounge' && unread > 0 && <span className={m.tileBadge} aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>}
              </Link>
            );
          })}
        </nav>

        {projects.length > 0 && (
          <>
            <p className={m.section}>Working on</p>
            <div className={m.list} role="radiogroup" aria-label="Active project">
              {projects.map((p) => {
                const on = p.id === activeProject?.id;
                return (
                  <button key={p.id} type="button" role="radio" aria-checked={on} className={`${m.row} ${on ? m.rowOn : ''}`} onClick={() => { switchProject(p); }}>
                    <span className={m.dot} style={{ background: p.accent_color || 'var(--accent)' }} aria-hidden />
                    <span style={{ color: on ? readable(p.accent_color || '#e8431a') : undefined }}>{p.title}</span>
                    {on ? <span className={m.rowMeta}>Active</span> : p.status ? <span className={m.rowMeta}>{String(p.status).replace(/-/g, ' ')}</span> : null}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>,
    document.body,
  );
}

export default function MobileTabBar() {
  const pathname = usePathname();
  const backPlan = useBackPlan(pathname);
  const { status } = useSession();
  // The pill steps aside for the keyboard, led by focus (barAside): the moment a field takes focus the pill is
  // already going, instead of riding the keyboard's rise up the screen and dropping behind it once the covered
  // height passed a threshold — the drag-then-fall the owner filmed (Nov 26, 2026). PhoneKeyboard runs the same
  // machine for the island and the rooms; the measured height still confirms and releases, so browser chrome
  // resizing while the page scrolls can never flip it half-way.
  const covered = keyboardSeen(usePhoneLayout());
  const [aside, setAside] = useState<BarAside>('off');
  useEffect(() => {
    const read = () => {
      const a = document.activeElement as HTMLElement | null;
      // Only a field that raises a soft keyboard counts: a focused checkbox, radio or slider must not hide the pill.
      const editable = isTypable(a);
      setAside((prev) => barAside(prev, covered, editable));
    };
    read();
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', read);
    return () => { document.removeEventListener('focusin', read); document.removeEventListener('focusout', read); };
  }, [covered]);
  const keyboard = aside !== 'off';
  const [more, setMore] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [start, setStart] = useState<CaptureStart | null>(null);
  const waiting = useOutbox().length;
  const [unread, setUnread] = useState(0);
  const authed = status === 'authed';
  // Only on a phone: on a desk the page would otherwise hold a hidden copy of the project's name.
  const phone = useIslandSurface() === 'pill';
  const { activeProject } = useProject();
  const { activeDescriptor } = usePill();

  useOnChange(pathname, () => { setMore(false); setCapturing(false); });
  // The island's Stop on a recording opens Capture, where the memo goes into the chosen project.
  useEffect(() => {
    if (!phone) return;
    const open = () => { setStart(null); setCapturing(true); };
    window.addEventListener(CAPTURE_OPEN_EVENT, open);
    return () => window.removeEventListener(CAPTURE_OPEN_EVENT, open);
  }, [phone]);
  // The home-screen shortcut and the share menu land on Today with what to
  // capture: open Capture with it, then tidy the address.
  const search = useLocationSearch();
  // Only where the pill is the surface: elsewhere this took the shared text out of the address and then showed nothing.
  const shared = useMemo(() => (phone && authed && (pathname === '/' || pathname === '/community') ? fromShare(new URLSearchParams(search)) : null), [phone, authed, pathname, search]);
  const sharedKey = shared ? search : '';
  // Open each share once — including one already in the address when this mounts.
  const [handledShare, setHandledShare] = useState('');
  if (sharedKey && shared && sharedKey !== handledShare) {
    setHandledShare(sharedKey);
    setStart(shared);
    setCapturing(true);
  } else if (!sharedKey && handledShare) {
    setHandledShare(''); // the address is tidied: the same share can come again
  }
  useEffect(() => { if (sharedKey) history.replaceState(history.state, '', '/'); }, [sharedKey]);
  const reloadUnread = useRef<(() => void) | null>(null);
  // The Lounge's unread count: read once signed in, then each minute while the app is on screen, and on coming back to it
  // (not within 15 s of the last read). A hidden tab or a phone in a pocket reads nothing: the count was the database's most
  // called function, read every minute by every open tab and again on every page change.
  useEffect(() => {
    if (!authed) return;
    let live = true;
    let last = 0;
    const load = (force?: unknown) => {
      if (document.visibilityState === 'hidden' || (force !== true && Date.now() - last < 15_000)) return;
      last = Date.now();
      getLoungeUnread().then((u) => {
        if (live) setUnread([...Object.values(u.channels), ...Object.values(u.people)].reduce((a, b) => a + b, 0));
      }).catch(() => {});
    };
    load();
    reloadUnread.current = () => load(true);
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    const t = setInterval(load, 60_000);
    return () => { live = false; reloadUnread.current = null; window.removeEventListener('focus', load); document.removeEventListener('visibilitychange', load); clearInterval(t); };
  }, [authed]);
  // Reading in the Lounge changes the count: leaving it reads the count again at once.
  const wasLounge = useRef(false);
  useEffect(() => {
    const inLounge = pathname === '/lounge' || pathname.startsWith('/lounge/');
    if (wasLounge.current && !inLounge) reloadUnread.current?.();
    wasLounge.current = inLounge;
  }, [pathname]);

  // Long-press the pill: the cheat sheet (the phone's Caps deck equivalent).
  // A tap still opens the menu sheet; the long press suppresses that click.
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const pillPress = {
    onPointerDown: () => {
      longPressed.current = false;
      pressTimer.current = setTimeout(() => {
        longPressed.current = true;
        window.dispatchEvent(new Event('mc-open-shortcuts'));
      }, 550);
    },
    onPointerUp: () => { if (pressTimer.current) clearTimeout(pressTimer.current); },
    onPointerLeave: () => { if (pressTimer.current) clearTimeout(pressTimer.current); },
    onContextMenu: (e: React.MouseEvent) => { if (longPressed.current) e.preventDefault(); },
  };
  const condition = useIslandCondition();
  const onSet = useOnSet();
  // Work that must not be lost (a call, a recording, an upload) holds the pill too, with its first control, as it holds
  // the dock. Lower kinds (sync, a timer, the music) stay on the dock and in their own screens: the pill has room for one.
  const held = useActivities().find((a) => priorityOf(a) >= 60) ?? null;
  if (!authed || !phone || hiddenOn(pathname)) return null;

  const route = islandRoute(pathname, !!activeProject);
  const place = activeDescriptor?.title || route.title;

  return (
    <>
      {/* While the keyboard is up the pill steps aside (the island does the same): slid off and made inert, so it is neither
          tappable nor reachable by Tab / a screen reader, and it comes back when the keyboard closes. */}
      <nav className={`${m.pill} ${keyboard ? m.hidden : ''}`} aria-label="Suite" data-mobile-tabbar data-keyboard={keyboard ? 'up' : 'down'}
        aria-hidden={keyboard || undefined} inert={keyboard}>
        {route.back && (
          <Link href={route.back.href} prefetch={false} className={m.pillBack} aria-label={`Back to ${backPlan.kind === 'history' ? islandRoute(backPlan.path).title : route.back.label}`} onClick={(e) => followBack(e, backPlan)}><ChevronLeft size={20} aria-hidden /></Link>
        )}
        <button type="button" className={m.pillMain} aria-expanded={more} aria-haspopup="dialog" {...pillPress} onClick={() => { if (!longPressed.current) setMore(true); }}
          aria-label={`Menu. ${[activeProject?.title, place, condition.label].filter(Boolean).join(' ')}${unread ? `, ${unread} unread` : ''}`}>
          <span className={m.pillDot} style={{ background: activeProject?.accent_color || 'var(--accent)' }} aria-hidden />
          <span className={m.pillText}>
            {activeProject?.title && <b>{activeProject.title}</b>}{' '}
            <span>{place}</span>{' '}
            {condition.label && <span className={m.pillCondition} data-kind={condition.kind} role="status">{condition.label}</span>}
          </span>
          {unread > 0 && <span className={m.pillUnread} aria-hidden>{unread > 99 ? '99+' : unread}</span>}
        </button>
        {onSet && (
          <span className={m.pillOnset}>
            <Link href={ON_SET_HREF} className={m.pillOnsetLink} title={`${onSet.label}${onSet.line ? ` · ${onSet.line.full}` : ''}`}>{onSet.label}{onSet.line ? ` · ${onSet.line.short}` : ''}</Link>
            <button type="button" className={m.pillOnsetAway} aria-label="Step out of on set" onClick={onSet.away}>×</button>
          </span>
        )}
        {held && (
          <span className={m.pillOnset} data-activity={held.kind}>
            <span className={m.pillOnsetLink} role="status" title={held.detail ? `${held.title} · ${held.detail}` : held.title}>{held.title}{held.detail ? ` · ${held.detail}` : ''}</span>
            {held.controls?.[0] && <button type="button" className={m.pillActivityBtn} onClick={held.controls[0].run}>{held.controls[0].label}</button>}
          </span>
        )}
        <button type="button" className={m.pillCapture} aria-haspopup="dialog" aria-expanded={capturing} aria-label="Capture" onClick={() => { setStart(null); setCapturing(true); }}>
          <Plus size={22} aria-hidden />
          {waiting > 0 && <span className={m.pillWaiting} aria-label={`${waiting} waiting to send`}>{waiting}</span>}
        </button>
      </nav>
      {more && <MoreSheet onClose={() => setMore(false)} unread={unread} />}
      {capturing && <CaptureSheet start={start} onClose={() => setCapturing(false)} />}
    </>
  );
}
