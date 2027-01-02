'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

// The island: the suite's one piece of chrome at desk size. A single floating
// surface at the foot of the screen that takes the shape of what you're doing —
// a quiet pill saying where you are; the controls of whatever the pointer is on;
// the whole suite when you reach for it; a keyboard deck under Caps Lock; a dot
// while you type. Which shape, and why: lib/island/mode.

import React, { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useEdgeFades } from '@/components/ui/fades';
import { m, AnimatePresence } from 'framer-motion';
import { Home, FileText, LayoutGrid, MessageSquare, Briefcase, FolderOpen, User, Settings, Search, Check, Columns2, Compass, ChevronLeft, Undo2, Plus, Map as MapIcon, Library, ClipboardList, Clapperboard, Scissors, Send, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { splitHref } from '@/lib/split/pane';
import { useProject, useSession } from '@/lib/os';
import { useSwitchProject } from '@/lib/os/project-switch';
import { ZoneKeyHints } from '@/components/island/ZoneKeyHints';
import { usePill, capsLockOn } from '@/lib/os/PillContext';
import { useTransientContext } from '@/lib/island/transientContext';
import { stepField, swipeStep } from '@/lib/island/fieldStep';
import { islandMode, isDeck, isEditable, isTypingKey, isTypingTarget } from '@/lib/island/mode';
import { afterPress } from '@/lib/island/after-press';
import { ON_SET_HREF } from '@/lib/island/onset';
import { followBack, useBackPlan } from '@/lib/island/useBackPlan';
import { useOnSet } from '@/lib/island/useOnSet';
import { useIslandCondition } from '@/lib/island/useIslandCondition';
import { useActivities } from '@/lib/island/activities';
import { pauseNotice, resumeNotice } from '@/lib/island/noticeActivity';
import { ActivityBridges } from '@/components/island/ActivityBridges';
import { ACTIVITY_TONE_COLOR, ActivityControls, ActivityLabel } from '@/components/island/IslandActivity';
import { islandHidden, islandRoute, type IslandApp } from '@/lib/island/routes';
import { assignDeckKeys, deckKeyForEvent, type PillSlot } from '@/lib/island/slots';
import { KEYMAP_EVENT, SUITE_APPS, readKeymapOverrides, resolveKeymap, writeKeymapOverrides, type SuiteApp } from '@/lib/island/keymap';
import { loadUiPrefs } from '@/lib/os/uiPrefs';
import { createLayerHold, layerHoldLabel, type LayerHold, type LayerHoldState } from '@/lib/island/layerHold';
import { countKeyUse } from '@/lib/island/keyUse';
import { peekUndo, scopeOf, subscribeUndo } from '@/lib/os/undo';
import { ISLAND_SCALE_EVENT, islandReserve, readIslandScale } from '@/lib/island/scale';
import { SPLIT_BUTTON_EVENT, readSplitButtonPref, splitButtonVisible } from '@/lib/island/splitButton';
import {
  DECK_APPS_EVENT, DECK_APPS_MAX, deckDragSuppressesClick, deckRenderCount,
  deckWidthForCount, deckWidthTransition, deckWindow, dragDeckWidth,
  readDeckApps, snapDeckCount, writeDeckApps,
} from '@/lib/island/deckWindow';
import { ISLAND_PREFS_EVENT, applyIslandPrefs, dotIdleMs, readIslandPrefs } from '@/lib/island/prefs';
import { readable, readableText } from '@/lib/util/color';
import NotificationBell from './NotificationBell';
import { closeIslandPopovers, useIslandPopover } from '@/lib/island/popover';
import { lazyPanel } from '@/components/ui/lazyPanel';
import s from '../island/island.module.css';
import { useIslandSurface } from '@/lib/island/useIslandSurface';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { useHubUnread } from '@/components/hub/useHubUnread';
import { CaptureSheet, fromShare, useOutbox, type CaptureStart } from '@/components/mobile/Capture';
import { CAPTURE_OPEN_EVENT } from '@/lib/pocket/recorder';
import { useLocationSearch } from '@/lib/hooks/useSearchParam';
import { ToolMap } from '@/components/island/ToolMap';
import { currentPlaceId, recordPlace } from '@/lib/island/places';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import { Button } from '@/components/ui/Button';

const GlobalAudioWidget = lazyPanel(() => import('@/components/shell/GlobalAudioWidget').then((m) => m.default), { silent: true });

const APPS: { id: IslandApp; name: string; icon: typeof Home; path: string; color: string }[] = [
  { id: 'home',      name: 'Home',      icon: Home,          path: '/'         , color: 'var(--accent)' },
  { id: 'editor',    name: 'ScriptOS',  icon: FileText,      path: '/editor',    color: 'var(--accent)' },
  { id: 'studio',    name: 'Studio',    icon: LayoutGrid,    path: '/studio',    color: 'var(--violet)' },
  { id: 'lounge',    name: 'Lounge',    icon: MessageSquare, path: '/lounge',    color: 'var(--ok)' },
  { id: 'portfolio', name: 'Portfolio', icon: Briefcase,     path: '/portfolio', color: 'var(--warn)' },
];

/** The Q–P row's glyphs, by suite-app id (lib/island/keymap.ts owns the row itself: order, keys, hrefs). */
const APP_ICONS: Record<string, typeof Home> = {
  home: Home, write: FileText, library: Library, prep: ClipboardList, shoot: Clapperboard,
  post: Scissors, release: Send, office: Wallet, lounge: MessageSquare, portfolio: Briefcase,
};

const MORPH = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 } as const;
/** How close the pointer gets before the island leans in. */
const NEAR = 90;
const LEAVE_MS = 260;
/** How long a pointer rests on a pill that holds an activity before the island opens. */
const INTENT_MS = 350;
/** After the pill opens under the pointer, a click where the pill was still means "open", not whatever slid in there. */
const ARRIVE_MS = 700;
/** The typing dot's hold is a dial now (Settings › Island); 6s is the house default. */

interface Control {
  id: string;
  kind: 'toggle' | 'action' | 'link' | 'jump';
  /** A jump (go fix this) takes no deck digit: those belong to contextual zone controls. */
  keyless?: boolean;
  label: string;
  slot?: PillSlot;
  active?: boolean;
  href?: string;
  run: () => void;
}

function ProjectSwitcher({ onClose, highlight = -1, compact = false }: { onClose: () => void; highlight?: number; compact?: boolean }) {
  const { projects, loading: projectsLoading, activeProject, setActiveProject } = useProject();
  const switchProject = useSwitchProject();
  const router = useRouter();
  // On a phone the list spans the screen above the island, like the bell's panel — centred on its button
  // it ran off the left edge whenever the button sat left of centre (the owner's shots, Nov 26, 2026).
  // --island-room is the island's own measure of the space over it; the bottom lands just above its top.
  const fit: React.CSSProperties = compact
    ? { position: 'fixed', left: 12, right: 12, bottom: 'calc(100dvh - var(--island-room, 70dvh) - 14px)', width: 'auto', marginBottom: 0 }
    : { position: 'absolute', bottom: '100%', left: '50%', width: 220, marginBottom: 14 };
  return (
    <m.div
      role="listbox" aria-label="Projects"
      // x centres it over its button (a CSS transform here would be overwritten by the animation).
      initial={{ opacity: 0, x: compact ? 0 : '-50%', y: 10, scale: 0.95 }}
      animate={{ opacity: 1, x: compact ? 0 : '-50%', y: 0, scale: 1 }}
      exit={{ opacity: 0, x: compact ? 0 : '-50%', y: 10, scale: 0.95 }}
      transition={{ duration: DUR.base, ease: EASE_EXPO }}
      className="island-popover"
      style={{
        ...fit,
        backdropFilter: 'var(--frost, none)', WebkitBackdropFilter: 'var(--frost, none)',
        borderRadius: 14,
        padding: 10,
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: 'min(60dvh, 420px, var(--island-room, 60dvh))',
        overflowY: 'auto',
        zIndex: 10,
      }}
    >
      <div style={{
        fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
        textTransform: 'var(--caps)', color: 'var(--fg-dim)',
        padding: '4px 8px 8px',
        borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)',
        marginBottom: 6,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        Projects
        <Link href="/projects" prefetch={false} onClick={onClose} style={{
          color: 'var(--accent)', textDecoration: 'none', fontSize: 11,
          letterSpacing: 'var(--caps-track)',
          transition: 'color var(--dur)',
        }}
          onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--fg)')}
          onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--accent)')}
        >
          All →
        </Link>
      </div>

      {projects.length === 0 && (
        <div role={projectsLoading ? 'status' : undefined} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', padding: '10px 8px', letterSpacing: 'var(--caps-track)' }}>
          {projectsLoading ? 'Loading projects…' : 'No projects yet.'}
        </div>
      )}
      {highlight >= 0 && projects.length > 0 && (
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', padding: '0 8px 6px' }}>↑↓ choose · Enter opens · 1–9 picks</div>
      )}
      {projects.map((proj, i) => {
        const color = proj.accent_color || 'var(--accent)';
        const isActive = activeProject?.id === proj.id;
        const focused = highlight === i;
        return (
          <m.div
            key={proj.id}
            role="option"
            aria-selected={focused}
            data-key-focus={focused ? 'true' : undefined}
            ref={focused ? (el) => { el?.scrollIntoView?.({ block: 'nearest' }); } : undefined}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(i, 12) * 0.04 }}
            onClick={() => { switchProject(proj); onClose(); }}
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 8px', borderRadius: 8, cursor: 'pointer',
              background: focused ? 'var(--border)' : isActive ? 'rgba(var(--ink-rgb), 0.06)' : 'transparent',
              outline: focused ? '2px solid var(--accent)' : 'none', outlineOffset: -2,
              transition: 'background var(--dur)',
            }}
            whileHover={{ background: 'rgba(var(--ink-rgb), 0.05)' } as any}
          >
            {i < 9 && highlight >= 0 && <kbd aria-hidden style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', minWidth: 10 }}>{i + 1}</kbd>}
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: color, boxShadow: `0 0 8px ${color}`, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--display)', fontSize: '0.78rem', letterSpacing: '-0.02em', color: 'var(--fg)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {proj.title}
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', textTransform: 'var(--caps)' }}>
                {proj.status || 'project'}
              </div>
            </div>
            {isActive && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', flexShrink: 0 }}>ACTIVE</div>}
            <Button variant="bare"
              onClick={(e) => { e.stopPropagation(); setActiveProject(proj); onClose(); router.push(`/projects/${proj.id}`); }}
              aria-label="open hub"
              style={{ background: 'none', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', fontSize: 12, flexShrink: 0 }}
            >›</Button>
          </m.div>
        );
      })}
    </m.div>
  );
}

/** The handle's title: how the keys are turned on, as this person has them. */
function keysHint(caps: boolean, hold: string): string {
  const ways = [caps ? 'Caps Lock' : '', hold ? `hold ${hold} and let go` : ''].filter(Boolean);
  return ways.length ? `Everything in the suite · ${ways.join(', or ')}, for keys` : 'Everything in the suite';
}

const Key = ({ children }: { children: React.ReactNode }) => <kbd className={s.key} aria-hidden>{children}</kbd>;

export default function EcosystemTaskbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeProject } = useProject();
  const { activeDescriptor, zoneActive, zoneChain, contextSource, transient, kbActive, kbActiveRef, clearPin, pinHeld, adoptLinger, emit } = usePill();

  const { status } = useSession();
  // Public pages carry no app chrome (lib/island/routes.ts islandHidden):
  // the landing while signed out, the showcase, auth, legal, shared links.
  const noDock = islandHidden(pathname, status);

  // Publish the room the island takes at rest as --taskbar-height. Pages no
  // longer end above a full-width band: scrolling pages pad their end by it,
  // and full-height ones (Lounge, editor) lift only the column it sits over.
  // It stays put while the island opens — that overlays, it doesn't reflow.
  // 0 where there is no island (phones use the tab bar).
  const dockRef = useRef<HTMLElement>(null);
  const surface = useIslandSurface();
  const compact = surface === 'compact-dock';
  // A phone on its side gets the desk dock at landscape width, where the strip scrolls sideways —
  // a panel anchored to its button is then clipped by that scroller and runs off the edge. Its
  // panels (projects, Map; the bell and Sound read the same query) take the phone sheet instead.
  const landscape = useMediaQuery('(pointer: coarse) and (max-height: 500px)');
  // The deck's strip scrolls sideways at 900px and under (island.module.css); a panel anchored to a
  // button inside that scroller is clipped by it on both axes, so those widths take the sheet too.
  const narrowDeck = useMediaQuery('(max-width: 900px)');
  const sheet = compact || landscape || narrowDeck;
  // A sideways phone is wider than the compact width, but it is still the phone in someone's hand.
  const hasCapture = compact || landscape;

  // On a phone the island carries Capture beside it — the one thing people do
  // on set, a single tap away (it lived on the tab bar's pill before the
  // island took over the phone). The share sheet and the home-screen shortcut
  // land here too: what another app shared opens Capture with it, once.
  const [capturing, setCapturing] = useState(false);
  const [captureStart, setCaptureStart] = useState<CaptureStart | null>(null);
  const waiting = useOutbox().length;
  const search = useLocationSearch();
  const shared = useMemo(() => (hasCapture && status === 'authed' && (pathname === '/' || pathname === '/community') ? fromShare(new URLSearchParams(search)) : null), [hasCapture, status, pathname, search]);
  const sharedKey = shared ? search : '';
  const [handledShare, setHandledShare] = useState('');
  if (sharedKey && shared && sharedKey !== handledShare) {
    setHandledShare(sharedKey);
    setCaptureStart(shared);
    setCapturing(true);
  } else if (!sharedKey && handledShare) {
    setHandledShare('');
  }
  useEffect(() => { if (sharedKey) history.replaceState(history.state, '', '/'); }, [sharedKey]);
  useOnChange(pathname, () => setCapturing(false));
  // The island's Stop on a recording opens Capture (a phone's dock has it), where the memo goes into the chosen project.
  useEffect(() => {
    if (!hasCapture) return;
    const open = () => { setCaptureStart(null); setCapturing(true); };
    window.addEventListener(CAPTURE_OPEN_EVENT, open);
    return () => window.removeEventListener(CAPTURE_OPEN_EVENT, open);
  }, [hasCapture]);
  // Its size is this device's choice (Settings › Island size); it follows the slider as it moves.
  const [scale, setScale] = useState(() => readIslandScale());
  useEffect(() => {
    const read = () => setScale(readIslandScale());
    read();
    window.addEventListener(ISLAND_SCALE_EVENT, read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener(ISLAND_SCALE_EVENT, read); window.removeEventListener('storage', read); };
  }, []);

  // The split-screen button is this device's choice too (Settings › Island); it follows the setting as it changes.
  const [splitPref, setSplitPref] = useState<boolean | null>(() => readSplitButtonPref());
  useEffect(() => {
    const read = () => setSplitPref(readSplitButtonPref());
    read();
    window.addEventListener(SPLIT_BUTTON_EVENT, read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener(SPLIT_BUTTON_EVENT, read); window.removeEventListener('storage', read); };
  }, []);
  const splitShown = splitButtonVisible(splitPref, compact);

  // The middle window (owner, 2026-12-13): 2–6 suite apps between the fixed
  // anchors and the right cluster. The count is this device's choice,
  // remembered like the island's size; hovering with a mouse opens it to 6,
  // dragging/swiping it snaps between detents and remembers where it lands.
  const [deckApps, setDeckApps] = useState(() => readDeckApps());
  useEffect(() => {
    const read = () => setDeckApps(readDeckApps());
    read();
    window.addEventListener(DECK_APPS_EVENT, read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener(DECK_APPS_EVENT, read); window.removeEventListener('storage', read); };
  }, []);
  const [deckHover, setDeckHover] = useState(false);
  const [deckDragWidth, setDeckDragWidth] = useState<number | null>(null);
  const [deckPitch, setDeckPitch] = useState(46);
  const stripRef = useRef<HTMLDivElement>(null);
  const deckDrag = useRef<{ pointerId: number; startX: number; startWidth: number; captured: boolean } | null>(null);
  const deckSuppressClick = useRef(false);
  const [deckHoverSuppressed, setDeckHoverSuppressed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReducedMotion(mq.matches);
    read();
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);
  /** One app button's real width (island size, narrow windows) — the detent pitch. */
  const measureDeckPitch = () => {
    const first = stripRef.current?.firstElementChild as HTMLElement | null;
    const w = first?.offsetWidth ?? 0;
    if (w > 0) setDeckPitch((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
    return w > 0 ? w : deckPitch;
  };

  // A scrollable strip keeps the page you are on in reach: when the route changes, the current app
  // is centred in the strip instead of sitting off its edge.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const cur = nav.querySelector('[aria-current="page"]');
    if (!cur) return;
    const nr = nav.getBoundingClientRect();
    const cr = (cur as HTMLElement).getBoundingClientRect();
    nav.scrollLeft += cr.left - nr.left - (nav.clientWidth - cr.width) / 2;
  }, [pathname]);
  useEffect(() => {
    const el = dockRef.current;
    const root = document.documentElement;
    if (noDock || !el) { root.style.setProperty('--taskbar-height', '0px'); return; }
    const publish = () => root.style.setProperty('--taskbar-height', `${el.offsetHeight ? islandReserve(scale) : 0}px`);
    publish();
    window.addEventListener('resize', publish);
    return () => { window.removeEventListener('resize', publish); root.style.removeProperty('--taskbar-height'); };
  }, [noDock, scale, surface]);

  // The room above the island, for the menus that open upward: they scroll inside it instead of running off the top.
  // The same measure publishes --island-height on the root: the island's full height right now, open
  // deck included. --taskbar-height stays the resting reserve (pages must not reflow when the deck
  // opens), but a modal sheet has to clear the deck as it is, not as it rests.
  useEffect(() => {
    const dock = dockRef.current;
    const root = document.documentElement;
    if (noDock || !dock) { root.style.setProperty('--island-height', '0px'); return; }
    const measure = () => {
      const rect = islandRef.current?.getBoundingClientRect();
      const top = rect?.top ?? 0;
      dock.style.setProperty('--island-room', `${Math.max(120, Math.floor(top - 24))}px`);
      root.style.setProperty('--island-height', `${rect ? Math.ceil(rect.height) : 0}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    const el = islandRef.current;
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(measure) : null;
    if (ro && el) ro.observe(el);
    return () => { window.removeEventListener('resize', measure); ro?.disconnect(); root.style.removeProperty('--island-height'); };
  }, [noDock, scale, surface]);

  // The person's keymap (Settings › Island): the account's binding
  // (ui_prefs.keymap) is the truth on every device; this device's cache is
  // the instant paint and the offline fallback. The deck, the hints and the
  // handler all read this one resolution, so a shown key is the bound key.
  const [keymap, setKeymap] = useState(() => resolveKeymap({}));
  useEffect(() => {
    const read = () => setKeymap(resolveKeymap(readKeymapOverrides()));
    read();
    // Account wins when it answers; a failed/absent read keeps the device map.
    loadUiPrefs().then((prefs) => {
      if (prefs.keymap) writeKeymapOverrides(prefs.keymap);
    }).catch(() => { /* device map stands */ });
    window.addEventListener(KEYMAP_EVENT, read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener(KEYMAP_EVENT, read); window.removeEventListener('storage', read); };
  }, []);

  // ── What the person is doing ─────────────────────────────────────────────
  const islandRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  // The suite row scrolls sideways on a phone with its scrollbar hidden; the house edge fade shows that it goes on (3.89).
  const navFades = useEdgeFades<HTMLDivElement>();
  const navFadeRef = navFades.ref;
  // The row is always mounted, so hand it to the fade once it is in the page.
  useEffect(() => { navFadeRef(navRef.current); }, [navFadeRef]);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arrival = useRef<{ at: number; pill: DOMRect; capture?: DOMRect } | null>(null);
  const swallowClick = useRef(false);
  const swipeFrom = useRef<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);       // a menu of the island's is open
  const [kbFocus, setKbFocus] = useState(false); // keyboard focus is inside
  const [pinned, setPinned] = useState(false);   // opened with the dot
  const [near, setNear] = useState(false);
  const [typing, setTyping] = useState(false);
  const [capsDismissed, setCapsDismissed] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const { rootRef: projectsRoot, buttonRef: projectsButton } = useIslandPopover<HTMLSpanElement>('projects', projectsOpen, () => setProjectsOpen(false));
  const { projects: allProjects, activeProject: currentProject } = useProject();
  // One project verb: the row, the palette and the phone's sheet switch the same way.
  const pickProject = useSwitchProject();
  const [projIdx, setProjIdx] = useState(-1);
  const [kbFocusIndex, setKbFocusIndex] = useState(-1);

  // What is running (a sprint, the offline queue, a call, music) is held on the island; "+N" shows the next when there are several.
  // <ActivityBridges /> (rendered below) watches the things that change every second, apart from this component.
  const activities = useActivities();
  const [pick, setPick] = useState(0);
  const shownIndex = activities.length ? pick % activities.length : 0;

  // Which states this person has switched off (Settings › Island), per device.
  const [statePrefs, setStatePrefs] = useState(() => readIslandPrefs());
  useEffect(() => {
    const read = () => setStatePrefs(readIslandPrefs());
    read();
    window.addEventListener(ISLAND_PREFS_EVENT, read);
    window.addEventListener('storage', read);
    return () => { window.removeEventListener(ISLAND_PREFS_EVENT, read); window.removeEventListener('storage', read); };
  }, []);
  // "Running things" off means off everywhere: no shape, and no label, controls, tone or pulse
  // leaking onto the open deck or the typing dot either.
  const activity = statePrefs.activity ? activities[shownIndex] ?? null : null;
  const engaged = hover || held || kbFocus || pinned || projectsOpen || mapOpen;
  // The context shape is a moment: it expands when the place or the thing under the pointer changes, then rests.
  // A thing selected by a deliberate hold (the phone's way in) keeps it up until it is let go: there is
  // no hover on a phone to bring it back, so a hold that showed its controls for three seconds and then
  // hid them was a dead end.
  const contextShown = useTransientContext(zoneActive ? `${pathname}|${zoneChain.map((z) => z.title).join(' › ')}` : '', engaged || pinHeld);

  // The keys layer without Caps Lock (lib/island/layerHold.ts): hold the chosen key on its own, let go,
  // and the deck takes keys as it does with Caps Lock on. `latchRef` is the event-time truth, like kbActiveRef.
  const [holdState, setHoldState] = useState<LayerHoldState>('idle');
  const latchRef = useRef(false);
  /** The hold key is down and the layer is up (momentary): its keys are heard with the hold key still held. */
  const peekRef = useRef(false);
  const holdRef = useRef<LayerHold | null>(null);
  // Caps Lock is the layer's key unless the person gave it back to capitals (Settings › Island).
  const capsLayer = kbActive && keymap.capsLock;
  const layerOn = capsLayer || holdState === 'latched' || holdState === 'peek';
  const holdLabel = layerHoldLabel(keymap.layerHold);

  const mode = islandMode(applyIslandPrefs({
    caps: layerOn, capsDismissed, typing,
    engaged,
    zone: zoneActive && contextShown, live: !!transient, activity: !!activity,
  }, statePrefs));
  const deck = isDeck(mode);
  // The middle window's detents are measured from a real button once the
  // deck stands (it is display:none at rest) and when the size changes.
  useEffect(() => { if (deck) measureDeckPitch(); }, [deck, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Every control on the deck answers to a key while Caps Lock is on. */
  const keys = deck && layerOn && !capsDismissed && statePrefs.caps;

  // A panel of the island's open (bell, Sound, projects, Map) holds the deck open; the last one
  // closing lets it rest again. Read from the buttons' own aria-expanded, so a panel closed by
  // Escape, an outside press or a route change cannot leave the deck standing as a remnant —
  // the old leave-timer check only ever set held, never cleared it.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof MutationObserver === 'undefined') return;
    const read = () => setHeld(!!nav.querySelector('[aria-expanded="true"]'));
    read();
    const mo = new MutationObserver(read);
    mo.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] });
    return () => mo.disconnect();
  }, [noDock]);

  useEffect(() => () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    if (intentTimer.current) clearTimeout(intentTimer.current);
  }, []);
  useOnChange(kbActive, (on) => { if (!on) setCapsDismissed(false); });
  // The project list opens on the active project; its keys (arrows, Enter, 1–9) are the list's while it is open.
  useOnChange(projectsOpen, (open) => { setProjIdx(open ? Math.max(0, allProjects.findIndex((p) => p.id === currentProject?.id)) : -1); });

  // The hold layer's listeners. Caps Lock already on is the layer itself; a hold that starts in a text
  // field is the field's (Ctrl+A, Shift for capitals), and focus going into one ends a latch.
  useEffect(() => {
    if (noDock || !statePrefs.caps || keymap.layerHold === 'off') { holdRef.current = null; return; }
    const h = createLayerHold(keymap.layerHold, {
      momentary: true,
      onChange: (st) => {
        latchRef.current = st === 'latched';
        peekRef.current = st === 'peek';
        setHoldState(st);
        if (st === 'peek') setCapsDismissed(false);
      },
    });
    holdRef.current = h;
    const down = (e: KeyboardEvent) => {
      if (isEditable(e.target)) { h.release(); return; }
      if (keymap.capsLock && capsLockOn(kbActiveRef.current, e)) { h.interrupt(); return; }
      if (h.state() === 'peek' && deckKeyForEvent(e)) return; // a key the layer owns, with the hold key still down: not an ordinary shortcut
      h.keydown(e);
    };
    const up = (e: KeyboardEvent) => { if (h.state() === 'peek' && e.key === 'Alt') e.preventDefault(); /* a held Alt let go would focus the browser menu */ h.keyup(e); };
    const interrupt = () => h.interrupt();
    const focusIn = (e: FocusEvent) => { if (isTypingTarget(e.target)) h.release(); };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('pointerdown', interrupt, true);
    window.addEventListener('wheel', interrupt, { capture: true, passive: true });
    window.addEventListener('blur', interrupt);
    window.addEventListener('focusin', focusIn, true);
    return () => {
      h.release(); // tells onChange 'idle', so a changed key or a switched-off layer never leaves the deck up
      h.dispose();
      if (holdRef.current === h) holdRef.current = null;
      latchRef.current = false;
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      window.removeEventListener('pointerdown', interrupt, true);
      window.removeEventListener('wheel', interrupt, true);
      window.removeEventListener('blur', interrupt);
      window.removeEventListener('focusin', focusIn, true);
    };
  }, [noDock, statePrefs.caps, keymap.layerHold, keymap.capsLock, kbActiveRef]);

  // A new page: put the island away.
  // A new place is the path and its query together: the Studio's tabs, a search result, Back and
  // Forward all move the query and keep the path, and keying on the path alone left the island on the
  // place before (the selected tab's controls and name after Back; every clicked tab outlined).
  const place = `${pathname}?${search}`;
  useOnChange(place, () => { setProjectsOpen(false); setMapOpen(false); setPinned(false); setHeld(false); setKbFocus(false); closeIslandPopovers(); });
  useEffect(() => {
    clearPin();
    holdRef.current?.release(); // the held layer ends with the page, as the selection does
    const active = document.activeElement as HTMLElement | null;
    if (active && islandRef.current?.contains(active)) active.blur();
  }, [place, clearPin]);

  // Clicking away closes whatever the island had open.
  useEffect(() => {
    if (!projectsOpen && !held && !pinned) return;
    const handler = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('[data-taskbar]')) return;
      setProjectsOpen(false); setHeld(false); setPinned(false);
    };
    // Capture phase, so this runs before an open menu's own press-outside handler. That one changes state, React re-renders
    // between the two listeners, and a bubble-phase listener here was replaced mid-press and never ran: the island stayed open.
    document.addEventListener('mousedown', handler, true);
    return () => document.removeEventListener('mousedown', handler, true);
  }, [projectsOpen, held, pinned]);

  // Typing shrinks it to a dot. Keys are only one way text arrives — paste,
  // IME composition, dictation, autofill and phone keyboards (key
  // "Unidentified") all land as input/composition events — so those count
  // too. The dot holds through a thinking pause (6s idle) and lets go at
  // once when focus leaves the field, instead of flapping back mid-sentence
  // (after the press that took focus is released: see lib/island/after-press).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const release = afterPress(window);
    const hold = () => {
      release.cancel();
      setTyping(true);
      if (timer) clearTimeout(timer);
      const idle = dotIdleMs({ dotIdle: statePrefs.dotIdle });
      timer = idle == null ? null : setTimeout(() => setTyping(false), idle);
    };
    const onKey = (e: KeyboardEvent) => { if (isTypingKey(e)) hold(); };
    // `input` is heard in the bubble phase, after React's own handler. A state change from a capture listener is flushed
    // before React reads the field, and a render still waiting then writes the old value back over what was just typed.
    const onInput = (e: Event) => { if (isTypingTarget(e.target)) hold(); };
    const onFocusOut = (e: FocusEvent) => {
      if (!isTypingTarget(e.target) || isTypingTarget(e.relatedTarget)) return;
      if (timer) clearTimeout(timer);
      release.run(() => setTyping(false));
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('input', onInput);
    window.addEventListener('compositionstart', onInput, true);
    window.addEventListener('focusout', onFocusOut, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('input', onInput);
      window.removeEventListener('compositionstart', onInput, true);
      window.removeEventListener('focusout', onFocusOut, true);
      if (timer) clearTimeout(timer);
      release.dispose();
    };
  }, [statePrefs.dotIdle]);

  // It leans in as the pointer comes close.
  useEffect(() => {
    if (noDock || !statePrefs.near) return; // data-near is gated on the dial too, so a stale near never shows
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (frame || e.pointerType === 'touch') return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = islandRef.current?.getBoundingClientRect();
        if (!r) return;
        const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
        const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
        setNear(Math.hypot(dx, dy) < NEAR);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); if (frame) cancelAnimationFrame(frame); };
  }, [noDock, statePrefs.near]);

  // Switching project is worth a word.
  const lastProject = useRef<string | null>(null);
  const projectId = activeProject?.id ?? null;
  // What Z would take back here, if anything: the label of the newest undoable action in this tool.
  const undoLabel = useSyncExternalStore(subscribeUndo, () => peekUndo(scopeOf(pathname))?.label ?? null, () => null);
  const projectTitle = activeProject?.title;
  useEffect(() => {
    // From one project to another — not the first one arriving as the page loads.
    if (lastProject.current && projectId && lastProject.current !== projectId) emit(`Now in ${projectTitle}`, 'accent');
    lastProject.current = projectId;
  }, [projectId, projectTitle, emit]);

  // ── What it has to offer here ────────────────────────────────────────────
  const route = useMemo(() => islandRoute(pathname, !!activeProject), [pathname, activeProject]);
  const backPlan = useBackPlan(pathname);
  const condition = useIslandCondition();
  const onSet = useOnSet();
  const hubUnread = useHubUnread();
  const pathApp = APPS.find(a => (a.path !== '/' ? pathname.startsWith(a.path) : pathname === '/'));
  const app = pathApp ?? APPS.find(a => a.id === route.app);
  const Glyph = app?.icon ?? Compass;
  // The accent is text here (chips, the lead number), so a project's own colour is nudged until it reads.
  const accent = readable(activeDescriptor?.accent ?? app?.color ?? 'var(--accent)');
  const title = activeDescriptor?.title || route.title;
  const fields = activeDescriptor?.fields ?? [];
  const lead = fields[0];

  // The island switches places; it does not carry a remote control for the
  // page (owner, 2026-12-11). A stage publishes ambient fields and jumps
  // (the brain's go-fix-this) only — direct controls live in their workflow.
  // The one exception is a zone: the hovered thing's own controls, in
  // context, which take the deck's letter keys. Jumps take none.
  const controls = useMemo<Control[]>(() => [
    ...(activeDescriptor?.jumps ?? []).map((j): Control => ({ id: j.id, kind: 'jump', keyless: true, label: j.label, run: j.onClick })),
    ...(activeDescriptor?.toggles ?? []).map((t): Control => ({ id: t.id, kind: 'toggle', label: t.label, active: t.active, run: t.onToggle })),
    ...(activeDescriptor?.actions ?? []).map((a): Control => ({ id: a.id, kind: 'action', label: a.label, slot: a.slot, run: a.onClick })),
  ].slice(0, 20), [activeDescriptor]); // nine digits + the Shift overflow row, plus keyless jumps

  // Each contextual control's deck digit: a verb slot keeps its digit wherever its zone is; the rest fill what is free, then the Shift row.
  const deckKeys = useMemo(() => {
    const keyed = controls.filter((c) => !c.keyless);
    const assigned = assignDeckKeys(keyed, keymap.verbKeys);
    return controls.map((c) => (c.keyless ? undefined : assigned[keyed.indexOf(c)]));
  }, [controls, keymap]);

  useOnChange(keys, (k) => { if (!k) setKbFocusIndex(-1); });
  useOnChange(controls.length, () => setKbFocusIndex(-1));
  const focusedId = kbFocusIndex >= 0 ? controls[kbFocusIndex]?.id ?? null : null;

  const openSearch = () => window.dispatchEvent(new Event('mc-open-command-palette'));
  const openSplit = () => router.push(splitHref(window.location.pathname + window.location.search));

  // The Map (tool switching, Caps+0): where you are is lit, where you were
  // is pre-highlighted, so 0 then Enter bounces back. Standing in a place
  // records it in the bounce ring.
  const locationSearch = useLocationSearch();
  const herePlace = currentPlaceId(pathname, locationSearch);
  // The ring records the place the address names when the effect runs, not the snapshot the render saw: during a navigation the
  // render's search can lag the address (a load, or a short path rewritten to its query form), which wrote a phantom "overview"
  // between two real places and made Schedule no longer the previous place after Schedule, then Money.
  useEffect(() => {
    const id = currentPlaceId(window.location.pathname, window.location.search);
    if (id) recordPlace(id);
  }, [pathname, locationSearch]);
  useOnChange(pathname, () => setMapOpen(false));
  // The Map is one island popover among the others: opening it closes the
  // bell, Sound and projects, and opening any of those closes it — two
  // panels stacked over each other was the overlap. Escape and a press
  // outside close it (the popover hook), and when the island itself puts
  // itself away the Map goes with it instead of floating on as a remnant —
  // unless focus is in its filter, where typing is the point.
  const { rootRef: mapRootRef, buttonRef: mapButtonRef } = useIslandPopover<HTMLDivElement>('map', mapOpen, () => setMapOpen(false));
  // The Map counts as engaged (above), so the deck never rests under an open Map sheet —
  // the sheet floating over a resting pill was the remnant. Escape, an outside press, a
  // route change or another panel closes it through the popover hook.
  // One project verb: surfaces that name the project (Studio header) open
  // this switcher instead of carrying their own dropdown.
  useEffect(() => {
    const open = () => { setMapOpen(false); setProjectsOpen(true); setPinned(true); };
    window.addEventListener('mc-open-projects', open);
    return () => window.removeEventListener('mc-open-projects', open);
  }, []);

  // ── The Caps Lock layer: the deck, on keys ───────────────────────────────
  const onDeckKey = useEffectEvent((e: KeyboardEvent) => {
    // The gate lives in the handler, not in whether the listener below has been re-registered since
    // Caps Lock changed: the tracked state is written synchronously by the pill context's own listener,
    // so the first key after Caps Lock engages is heard — it cannot fall between the deck showing
    // (a render) and its keys being heard (what used to be a separate effect's subscription).
    if (noDock || capsDismissed || !statePrefs.caps || !(latchRef.current || peekRef.current || (keymap.capsLock && capsLockOn(kbActiveRef.current, e)))) return;
    // While the hold key is down (momentary), its own modifier is the layer, not a different shortcut.
    const hk = keymap.layerHold;
    if ((e.ctrlKey && !(peekRef.current && hk === 'control')) || (e.metaKey && !(peekRef.current && hk === 'meta')) || (e.altKey && !(peekRef.current && hk === 'alt')) || isEditable(e.target)) return;
    holdRef.current?.touch(); // a key on the held layer keeps it on
    // A focused disc owns the digit row and arrows (the disc layer): its own
    // key handler runs, the deck does not also fire a zone control.
    if ((document.activeElement as HTMLElement | null)?.closest?.('[data-mc-disc]') && /^[1-9]$|^Arrow(Left|Right|Up|Down)$|^Enter$|^Home$|^End$/.test(e.key)) return;
    const key = deckKeyForEvent(e);
    const done = () => { e.preventDefault(); };

    if (key === 'escape') { done(); setCapsDismissed(true); setProjectsOpen(false); setMapOpen(false); holdRef.current?.release(); return; }
    if (projectsOpen && allProjects.length) {
      const pick = (i: number) => { const proj = allProjects[i]; if (proj) { pickProject(proj); setProjectsOpen(false); } };
      if (key === 'arrowdown' || key === 'arrowright') { done(); setProjIdx((i) => (i + 1) % allProjects.length); return; }
      if (key === 'arrowup' || key === 'arrowleft') { done(); setProjIdx((i) => (i - 1 + allProjects.length) % allProjects.length); return; }
      if (key === 'enter') { done(); pick(Math.max(0, projIdx)); return; }
      if (key >= '1' && key <= '9') { done(); pick(parseInt(key, 10) - 1); return; }
    }
    // The Caps layer (owner, 2026-12-12; lib/island/keymap.ts): Tab is the
    // project, Q–P are the suite apps, 1–9 are the selected/hovered
    // thing's controls. Every key here reads the person's resolved map.
    const verbs = keymap.islandKeys;
    if (key === verbs.project && e.shiftKey) {
      // Shift+Tab: the script picker, project is Tab and script is its shift.
      done();
      if (pathname.startsWith('/editor')) window.dispatchEvent(new Event('mc-open-script-picker'));
      else emit('The script picker lives in Write (W, then Shift+Tab)', 'accent');
      return;
    }
    if (key === verbs.project && !e.shiftKey) { done(); setMapOpen(false); setProjectsOpen(v => !v); return; }
    if (key === verbs.cheat) { done(); window.dispatchEvent(new Event('mc-open-shortcuts')); return; }
    if (key === verbs.sync && !e.shiftKey) { done(); window.dispatchEvent(new Event('mc-sync-state')); return; }
    // Search is ~: the suite-wide palette. (E was its silent alias; E is
    // Library now, like every other app-row key.)
    if (key === verbs.search) { done(); openSearch(); return; }
    if (key === verbs.split) { done(); openSplit(); return; }
    // The Map lives on 0 (W is Write now): tool switching modelled on
    // project switching, 0 then Enter bounces back.
    if (key === verbs.map) { done(); setProjectsOpen(false); setMapOpen(v => !v); return; }
    if (key === verbs.undo && e.shiftKey) { done(); window.dispatchEvent(new Event('mc-redo')); return; }
    if (key === verbs.undo) { done(); window.dispatchEvent(new Event('mc-undo')); return; }
    {
      const app = SUITE_APPS.find((a) => keymap.appKeys[a.id] === key);
      if (app) {
        // Shift+Q–P: each app's secondary door (Write→Scenes, Library→Boards…).
        done(); setProjectsOpen(false); setMapOpen(false);
        router.push(e.shiftKey ? app.door.href : app.href);
        if (e.shiftKey) emit(`${app.name} · ${app.door.label}`, 'accent');
        return;
      }
    }

    const byKey = key.length === 1
      ? controls[deckKeys.findIndex((d) => d?.key === key && d.shift === e.shiftKey)]
      : undefined;
    if (byKey) { done(); countKeyUse(`${e.shiftKey ? 'shift+' : ''}${key}`, byKey.id); byKey.run(); return; }

    if (!controls.length) return;
    if (key === 'arrowright' || key === ']') { done(); setKbFocusIndex(i => (i + 1) % controls.length); return; }
    if (key === 'arrowleft' || key === '[') { done(); setKbFocusIndex(i => (i - 1 + controls.length) % controls.length); return; }
    if (key === 'enter' && kbFocusIndex >= 0 && controls[kbFocusIndex]) { done(); controls[kbFocusIndex].run(); }
  });
  // Registered once, on mount: onDeckKey itself decides whether a key is the deck's (see its gate).
  // Subscribing only while Caps Lock was on left the gap this fixes — the subscription ran in an effect
  // after the render that showed the deck, and a key dispatched in between (the island-projects-keys
  // flake: fails cold, passes on the warm retry) reached no handler at all.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onDeckKey(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // The Ctrl/Alt layers, for keyboards that remap Caps Lock away: Ctrl+Alt+Q–P
  // opens an app (plain Ctrl+Q/W/T are the browser's own and cannot be taken),
  // Alt+1–9 runs the hovered/selected thing's digit control outside the
  // editor, whose Alt row is tag mode. Neither fires while typing.
  const onLayerKey = useEffectEvent((e: KeyboardEvent) => {
    if (noDock || !statePrefs.caps || isEditable(e.target) || latchRef.current || peekRef.current || (keymap.capsLock && capsLockOn(kbActiveRef.current, e))) return;
    const key = deckKeyForEvent(e);
    if (e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey) {
      const app = SUITE_APPS.find((a) => keymap.appKeys[a.id] === key);
      if (app) { e.preventDefault(); router.push(app.href); }
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !pathname.startsWith('/editor') && /^[1-9]$/.test(key)) {
      const control = controls[deckKeys.findIndex((d) => d?.key === key && !d.shift)];
      if (control) { e.preventDefault(); countKeyUse(`alt+${key}`, control.id); control.run(); }
    }
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onLayerKey(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (noDock) return null;

  const openFromPointer = () => {
    if (!deck && islandRef.current) arrival.current = { at: performance.now(), pill: islandRef.current.getBoundingClientRect(), capture: islandRef.current.querySelector('[data-capture]')?.getBoundingClientRect() };
    setHover(true);
    setTyping(false);
  };
  const clearIntent = () => {
    if (intentTimer.current) { clearTimeout(intentTimer.current); intentTimer.current = null; }
  };
  // While an activity is held its buttons are for pressing, so a pointer going to one must not open the island
  // out from under it (the deck puts the suite's apps where those buttons were). The island opens for a pointer
  // that comes to rest on it, off the buttons; one still moving, or on a button, leaves it as it is.
  const pointAtActivity = (e: { clientX: number; clientY: number }) => {
    clearIntent();
    if (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-activity-controls]')) return;
    intentTimer.current = setTimeout(() => { intentTimer.current = null; openFromPointer(); }, INTENT_MS);
  };
  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pauseNotice();
    // The thing the pointer just left on its way here is what the deck acts on (lib/os/PillContext adoptLinger).
    adoptLinger();
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    if (mode === 'activity') { pointAtActivity(e); return; }
    // The deck trigger dial (Settings › Island): hover opens at once, intent after a
    // rest, click leaves opening to a press on the handle (keyboard focus still opens).
    if (statePrefs.trigger === 'click') return;
    if (statePrefs.trigger === 'intent') {
      clearIntent();
      intentTimer.current = setTimeout(() => { intentTimer.current = null; openFromPointer(); }, INTENT_MS);
      return;
    }
    openFromPointer();
  };
  // The pill opens as the pointer arrives, and its controls land where the pill was. A press
  // aimed at the pill must not land on one of them: it keeps the island open instead. (On
  // pointer-down, because the pill re-renders under the pointer and the browser then drops the click.)
  const arriving = (e: { clientX: number; clientY: number }) => {
    const a = arrival.current;
    if (!a) return false;
    const { pill } = a;
    const inside = e.clientX >= pill.left && e.clientX <= pill.right && e.clientY >= pill.top && e.clientY <= pill.bottom;
    if (!inside || performance.now() - a.at > ARRIVE_MS) { arrival.current = null; return false; }
    return true;
  };
  const onPress = (e: React.PointerEvent) => {
    swallowClick.current = false;
    if (e.pointerType === 'touch' || e.button !== 0 || !arriving(e)) return;
    const was = arrival.current?.capture;
    arrival.current = null;
    swallowClick.current = true;
    // Capture was already on the pill, and the opening deck moves it: a press where it was then still means Capture.
    if (was && e.clientX >= was.left && e.clientX <= was.right && e.clientY >= was.top && e.clientY <= was.bottom) {
      setCaptureStart(null);
      setCapturing(true);
      return;
    }
    setPinned(true);
  };
  // While a field has the keyboard the island is a dot, and a horizontal swipe on it steps to the next or previous field
  // (the keyboard's up and down arrows, in the app's own bar). The press must not take focus from the field, or the
  // keyboard would drop and the dot would grow back before the swipe finished.
  const steppable = mode === 'dot' && typing;
  const onSwipeDown = (e: React.PointerEvent) => { swipeFrom.current = steppable ? { x: e.clientX, y: e.clientY } : null; };
  // Stepping happens as soon as the finger has gone far enough (once per touch), so it does not wait for a lift that the
  // browser may turn into a pointercancel.
  const trySwipe = (e: React.PointerEvent, end: boolean) => {
    const from = swipeFrom.current;
    if (!from || !steppable) return false;
    const step = swipeStep(e.clientX - from.x, e.clientY - from.y);
    if (!step && !end) return true;
    swipeFrom.current = null;
    if (step && stepField(document, step)) swallowClick.current = true; // the swipe's click must not open the island
    return true;
  };
  const onSwipeUp = (e: React.PointerEvent) => { trySwipe(e, true); swipeFrom.current = null; };
  const onPressedClick = (e: React.MouseEvent) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const onLeave = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    resumeNotice();
    clearIntent();
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setHover(false), LEAVE_MS);
  };
  const close = () => {
    setPinned(false); setHeld(false); setProjectsOpen(false); setMapOpen(false); setKbFocus(false);
    closeIslandPopovers();
    const active = document.activeElement as HTMLElement | null;
    if (active && islandRef.current?.contains(active)) active.blur();
  };

  const renderControl = (c: Control, i: number) => {
    const hint = keys && deckKeys[i] ? <Key>{deckKeys[i]!.shift ? `⇧${deckKeys[i]!.key}` : deckKeys[i]!.key}</Key> : null;
    const kb = focusedId === c.id ? 'true' : undefined;
    if (c.kind === 'toggle') {
      return (
        <Button variant="bare" key={c.id} type="button" className={s.toggle} aria-pressed={!!c.active} data-kb={kb} onClick={c.run} title={c.label}>
          <span className={s.check}>{c.active && <Check size={12} strokeWidth={3} aria-hidden />}</span>
          <span className={s.chipLabel}>{c.label}</span>{hint}
        </Button>
      );
    }
    if (c.kind === 'link') {
      return <Link key={c.id} href={c.href!} prefetch={false} className={`${s.chip} ${s.chipQuiet}`} data-kb={kb} title={c.label}><span className={s.chipLabel}>{c.label}</span>{hint}</Link>;
    }
    return <Button variant="bare" key={c.id} type="button" className={s.chip} data-kb={kb} onClick={c.run} title={c.label}><span className={s.chipLabel}>{c.label}</span>{hint}</Button>;
  };

  const renderFields = (max: number) => fields.slice(0, max).map(f => (
    <span key={f.label} className={s.field}>
      <small>{f.label}</small>
      <span style={f.color ? { color: readableText(f.color) } : undefined}>{f.value}</span>
    </span>
  ));

  const crumbs = zoneChain.length > 1 ? (
    <span className={s.crumbs}>
      {zoneChain.map((z, i) => (
        <React.Fragment key={`${z.depth}-${z.title}`}>
          {i === zoneChain.length - 1 ? <b>{z.title}</b> : <><span>{z.title}</span><span aria-hidden>›</span></>}
        </React.Fragment>
      ))}
    </span>
  ) : null;

  // What the handle shows as its name: the crumbs when they are on screen (its accessible name has to contain the visible text).
  const handleTitle = crumbs && mode !== 'rest' && (mode === 'context' || deck) ? zoneChain.map((z) => z.title).join(' › ') : title;

  // On the deck, everything; over a page zone, just what acts on it (the links are a pointer-trip away anyway).
  const shown = deck ? controls : controls.filter(c => c.kind !== 'link');
  const hasControls = (deck || mode === 'context') && (fields.length > 0 || shown.length > 0);

  const appIsActive = (a: SuiteApp) => {
    const [aPath, aQuery] = a.href.split('?');
    const here = new URLSearchParams(locationSearch);
    return a.href === '/'
      ? pathname === '/'
      : pathname.startsWith(aPath) && (!aQuery || [...new URLSearchParams(aQuery)].every(([k, v]) => here.get(k) === v));
  };

  // The middle window: the current app and what follows it, 2–6 wide.
  // Hovering (mouse) opens it fully; a drag holds the width in the hand
  // and snaps to a detent on release, remembering the count. Caps keys
  // and the Map reach every app whatever the window shows.
  const middleApps = SUITE_APPS.slice(1);
  const currentAppIndex = middleApps.findIndex(appIsActive);
  const deckTargetCount = deckHover && !deckHoverSuppressed ? DECK_APPS_MAX : deckApps;
  const deckWidth = deckDragWidth ?? deckWidthForCount(deckTargetCount, deckPitch);
  const deckShownApps = deckWindow(middleApps, currentAppIndex, deckRenderCount(deckWidth, deckPitch, middleApps.length));
  const onStripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const pitch = measureDeckPitch();
    deckDrag.current = { pointerId: e.pointerId, startX: e.clientX, startWidth: deckWidthForCount(deckTargetCount, pitch), captured: false };
  };
  const onStripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = deckDrag.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.captured) {
      if (!deckDragSuppressesClick(dx)) return;
      drag.captured = true;
      deckSuppressClick.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDeckDragWidth(dragDeckWidth(drag.startWidth, dx, deckPitch));
  };
  const onStripPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = deckDrag.current;
    deckDrag.current = null;
    if (!drag || e.pointerId !== drag.pointerId || !drag.captured) return;
    // Land on the nearest detent and remember it; hover does not reopen
    // the window until the pointer has left and come back.
    setDeckHoverSuppressed(true);
    setDeckApps(writeDeckApps(snapDeckCount(deckDragWidth ?? drag.startWidth, deckPitch)));
    setDeckDragWidth(null);
  };

  // One suite-app button, wherever it stands on the deck: Home leads the
  // row (owner, 2026-12-13), the rest follow the Map/Split cluster — both
  // read the same registry, so order and keycaps cannot drift apart.
  const renderSuiteApp = (a: SuiteApp) => {
    const Icon = APP_ICONS[a.id] ?? Compass;
    const isActive = appIsActive(a);
    return (
      <span key={a.id} className={s.slot} data-tip={`${a.name} · Caps Lock ${keymap.appKeys[a.id].toUpperCase()} · Shift for ${a.door.label}`}>
        <Link href={a.href} prefetch={false} className={s.btn} aria-label={a.id === 'home' && hubUnread ? `${a.name}, ${hubUnread} new` : a.name} aria-current={isActive ? 'page' : undefined}>
          <Icon size={20} strokeWidth={1.5} aria-hidden />{keys && <Key>{keymap.appKeys[a.id].toUpperCase()}</Key>}
          {a.id === 'home' && hubUnread > 0 && !keys && <span className={s.pip} style={{ background: 'var(--accent)' }} aria-hidden />}
        </Link>
      </span>
    );
  };

  // Profile and Settings, the personal cluster's links (Sound stands between them).
  const renderPersonalLink = (name: string, path: string, Icon: typeof User) => (
    <span className={s.slot} data-tip={name}>
      <Link href={path} prefetch={false} className={s.btn} aria-label={name} aria-current={pathname.startsWith(path) ? 'page' : undefined}>
        <Icon size={20} strokeWidth={1.5} aria-hidden />
      </Link>
    </span>
  );

  return (
    <>
    <nav ref={(el) => { dockRef.current = el; mapRootRef.current = el as HTMLDivElement | null; }} aria-label="Suite" className={`mc-dock ${s.dock}`} data-taskbar data-island={mode} data-held-pin={pinHeld && mode === 'context' ? 'true' : undefined} data-compact={surface === 'compact-dock' ? 'true' : undefined} style={{ '--island-scale': scale } as React.CSSProperties}>
      <ActivityBridges />
      <AnimatePresence>
        {mapOpen && (
          <ToolMap
            current={herePlace}
            projectId={activeProject?.id ?? null}
            compact={sheet}
            onGo={(href) => router.push(href)}
            onClose={() => setMapOpen(false)}
          />
        )}
      </AnimatePresence>
      <m.div
        layoutRoot
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: DUR.slower, ease: EASE_EXPO }}
        style={{ display: 'flex', justifyContent: 'center', maxWidth: '100%' }}
      >
        <m.div
          ref={islandRef}
          layout
          transition={MORPH}
          className={`mc-taskbar ${s.island}`}
          data-mode={mode}
          data-busy={activity?.tone === 'busy'}
          data-waiting={mode === 'dot' && (!!activity || (statePrefs.live && !!transient)) ? 'true' : undefined}
          data-deck={deck}
          data-dot={statePrefs.dot}
          data-near={near && statePrefs.near && !deck && mode !== 'dot'}
          style={{ borderRadius: 28, '--island-accent': (mode === 'activity' || mode === 'dot') && activity?.tone ? ACTIVITY_TONE_COLOR[activity.tone] : accent } as React.CSSProperties}
          onPointerEnter={onEnter}
          onPointerLeave={onLeave}
          onPointerDownCapture={onPress}
          onPointerDown={onSwipeDown}
          onPointerUp={onSwipeUp}
          onMouseDown={(e) => { if (steppable) e.preventDefault(); }}
          onPointerMove={(e) => {
            if (trySwipe(e, false)) return;
            if (arrival.current) { arriving(e); return; }
            if (e.pointerType === 'touch' || deck) return;
            if (mode === 'activity') { pointAtActivity(e); return; }
            // Rest means rest: a pointer still travelling across the island
            // re-arms the wait, so the deck opens only once it settles.
            if (statePrefs.trigger === 'intent') {
              clearIntent();
              intentTimer.current = setTimeout(() => { intentTimer.current = null; openFromPointer(); }, INTENT_MS);
            }
          }}
          onClickCapture={onPressedClick}
          // A click on the island itself (between its controls, or as it morphs under the pointer) keeps it open.
          onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button, input')) setPinned(true); }}
          onFocusCapture={(e) => {
            // Tabbing from a thing into the island brings the thing along, as a pointer does.
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) adoptLinger();
            const t = e.target as HTMLElement;
            if (t.matches(':focus-visible') && !t.closest('[data-activity-controls]')) setKbFocus(true);
          }}
          onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setKbFocus(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && deck) { e.stopPropagation(); close(); } }}
        >
          {/* The suite. Always mounted — the audio player lives here and must keep playing — and shown on the deck. */}
          <m.div ref={navRef} layout="position" className={`${s.nav} mc-edge-fade`} data-more-left={navFades.left || undefined} data-more-right={navFades.right || undefined}>
            {/* The owner's deck order (2026-12-13; DECK_ORDER in lib/island/keymap.ts):
                Home · Projects · Search | Tool Map · Split | the remaining suite apps
                in workflow order (W–P; Undo rides after them when there is one) |
                Notifications · Profile · Sound · Settings. The compact phone dock
                is this same row scrolled sideways. */}
            {renderSuiteApp(SUITE_APPS[0])}

            <span ref={projectsRoot} className={s.slot} data-tip={activeProject ? activeProject.title : 'Projects'} data-open={projectsOpen}>
              <Button variant="bare"
                ref={projectsButton}
                type="button"
                className={s.btn}
                aria-label="Switch project"
                aria-haspopup="true"
                aria-expanded={projectsOpen}
                onClick={() => setProjectsOpen(v => !v)}
                style={{ '--btn-accent': activeProject?.accent_color || 'var(--accent)' } as React.CSSProperties}
              >
                <FolderOpen size={16} strokeWidth={1.5} aria-hidden />
                {activeProject && !keys && <span className={s.pip} style={{ background: activeProject.accent_color || 'var(--accent)' }} aria-hidden />}
                {keys && <Key>Tab</Key>}
              </Button>
              <AnimatePresence>
                {projectsOpen && <ProjectSwitcher onClose={() => setProjectsOpen(false)} highlight={keys ? projIdx : -1} compact={sheet} />}
              </AnimatePresence>
            </span>

            <span className={s.slot} data-tip="Search · Caps Lock, then ~">
              <Button variant="bare" type="button" className={s.btn} aria-label="Search (Caps Lock, then tilde)" onClick={openSearch}>
                <Search size={16} strokeWidth={1.5} aria-hidden />{keys && <Key>~</Key>}
              </Button>
            </span>

            <span className={s.rule} aria-hidden />

            <span className={s.slot} data-tip="Tool map · Caps Lock, then 0">
              <Button ref={mapButtonRef} variant="icon" size="md" type="button" className={`${s.btn} ${s.mapBtn}`} aria-label="Tool map (Caps Lock, then 0)" aria-haspopup="dialog" aria-expanded={mapOpen} onClick={() => { setProjectsOpen(false); setMapOpen(v => !v); }}>
                <MapIcon size={16} strokeWidth={1.5} aria-hidden />{keys && <Key>{keymap.islandKeys.map.toUpperCase()}</Key>}
              </Button>
            </span>

            {splitShown && (
              <span className={s.slot} data-tip="Split screen · Ctrl \">
                <Button variant="bare" type="button" className={s.btn} aria-label="Split screen (Control-Backslash)" onClick={openSplit}>
                  <Columns2 size={16} strokeWidth={1.5} aria-hidden />{keys && <Key>\</Key>}
                </Button>
              </span>
            )}

            <span className={s.rule} aria-hidden />

            <m.div
              ref={stripRef}
              className={`mc-app-strip ${s.strip}`}
              role="group"
              aria-label={`Suite apps (Caps Lock, then W to P) — showing ${deckTargetCount} of ${middleApps.length}; drag or swipe to show 2 to 6`}
              data-deck-apps={deckTargetCount}
              animate={{ width: deckWidth }}
              transition={deckWidthTransition(reducedMotion, deckDragWidth !== null)}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') { measureDeckPitch(); setDeckHover(true); } }}
              onPointerLeave={(e) => { if (e.pointerType === 'mouse') { setDeckHover(false); setDeckHoverSuppressed(false); } }}
              onPointerDown={onStripPointerDown}
              onPointerMove={onStripPointerMove}
              onPointerUp={onStripPointerEnd}
              onPointerCancel={onStripPointerEnd}
              onClickCapture={(e) => { if (deckSuppressClick.current) { deckSuppressClick.current = false; e.preventDefault(); e.stopPropagation(); } }}
            >
              {deckShownApps.map(renderSuiteApp)}
            </m.div>

            {undoLabel && (
              <span className={s.slot} data-tip={`Undo: ${undoLabel}`}>
                <Button variant="bare" type="button" className={s.btn} aria-label={`Undo: ${undoLabel}`} onClick={() => window.dispatchEvent(new Event('mc-undo'))}>
                  <Undo2 size={16} strokeWidth={1.5} aria-hidden />{keys && <Key>{keymap.islandKeys.undo.toUpperCase()}</Key>}
                </Button>
              </span>
            )}

            <span className={s.rule} aria-hidden />

            <span className={s.bell}><NotificationBell /></span>

            {renderPersonalLink('Profile', '/profile', User)}

            <GlobalAudioWidget />

            {renderPersonalLink('Settings', '/settings', Settings)}
          </m.div>

          <m.div layout="position" className={s.main}>
            {route.back && mode !== 'dot' && (
              <Link
                href={route.back.href}
                prefetch={false}
                className={s.btn}
                aria-label={`Back to ${backPlan.kind === 'history' ? islandRoute(backPlan.path).title : route.back.label}`}
                onClick={(e) => followBack(e, backPlan)}
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden />
              </Link>
            )}
            {/* The change of context is announced even after the shape has gone back to rest. */}
            <span role="status" aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>{statePrefs.context && zoneActive && crumbs ? zoneChain.map((z) => z.title).join(' › ') : ''}</span>
            <Button variant="bare"
              type="button"
              className={s.handle}
              aria-label={pinned ? 'Close the island' : deck ? 'Keep the island open' : `Open the island — ${[
                handleTitle,
                mode === 'live' && transient ? transient.label : '',
                (mode === 'activity' || deck) && activity ? [activity.title, activity.detail].filter(Boolean).join(', ') : '',
                condition.label && mode !== 'dot' ? condition.label : '',
                mode === 'rest' && lead ? `${lead.label} ${lead.value}` : '',
              ].filter(Boolean).join(' ')}`}
              aria-pressed={pinned}
              title={deck ? (pinned ? 'Close' : 'Keep open') : keysHint(keymap.capsLock, holdLabel)}
              onClick={() => (pinned ? close() : setPinned(true))}
            >
              <span className={s.dot} data-pinned={pinned} aria-hidden />
              {mode === 'live' && transient && <span className={s.label} role="status">{transient.label}</span>}
              {/* An open island still says what it is holding: a call does not vanish from view because the deck came out. */}
              {(mode === 'activity' || deck) && activity && <ActivityLabel activity={activity} />}
              {/* One slot each, so what's under the pointer survives the change of shape. */}
              {mode === 'rest' && <span className={s.glyph}><Glyph size={16} strokeWidth={1.5} aria-hidden /></span>}
              {(mode === 'rest' || mode === 'context' || deck || (mode === 'dot' && statePrefs.dot === 'slim')) && ((mode !== 'rest' && mode !== 'dot' && crumbs) || <span className={s.title}>{title}</span>)}{' '}
              {condition.label && mode !== 'dot' && <span className={s.condition} data-kind={condition.kind} role="status">{condition.label}</span>}{' '}
              {mode === 'rest' && lead && <span className={s.lead}><small>{lead.label}</small>{' '}<span style={lead.color ? { color: readableText(lead.color) } : undefined}>{lead.value}</span></span>}
            </Button>
            {(mode === 'activity' || deck) && activity && <ActivityControls activity={activity} count={activities.length} onCycle={() => setPick(shownIndex + 1)} />}
            {onSet && mode === 'rest' && (
                <span className={s.onset}>
                  <Link href={ON_SET_HREF} prefetch={false} className={s.onsetLink}>{onSet.label}{onSet.line ? ` · ${onSet.line.full}` : ''}</Link>
                  <Button variant="bare" type="button" className={s.onsetAway} aria-label="Step out of on set" onClick={onSet.away}>×</Button>
                </span>
              )}

            {/* What the dot is about: the page's (or the hovered thing's) numbers and controls. */}
            {hasControls && (
              <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.base, delay: 0.05 }} className={s.inline} role="group" aria-label={`${title} controls`}>
                {renderFields(deck ? 4 : 3)}
                {fields.length > 0 && shown.length > 0 && <span className={s.rule} aria-hidden />}
                {shown.map(c => renderControl(c, controls.indexOf(c)))}
                {/* A selected thing can always be let go of from here: the one visible way out on a phone,
                    where there is no Escape and a tap elsewhere is easy to miss. */}
                {contextSource === 'selected' && (
                  <Button type="button" variant="ghost" size="sm" aria-label={`Let go of ${title}`} title={`Let go of ${title} · Esc`} onClick={() => clearPin()}>
                    <span aria-hidden>×</span>
                  </Button>
                )}
              </m.div>
            )}

            {/* Capture, beside the island on a phone — the pill's button, moved here with the surface. */}
            {hasCapture && (
              <Button variant="bare" type="button" data-capture className={s.captureBtn} aria-haspopup="dialog" aria-expanded={capturing} aria-label="Capture" onClick={() => { setCaptureStart(null); setCapturing(true); }}>
                <Plus size={20} strokeWidth={2} aria-hidden />
                {waiting > 0 && <span className={s.captureWaiting}>{waiting}</span>}
              </Button>
            )}
          </m.div>

          {/* On `keys`, not the caps shape: a pointer on the deck makes it 'open', and dropping this row then would
              move the deck out from under that pointer. */}
          {keys && statePrefs.hints && (
            <m.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: DUR.base, delay: 0.05 }} className={s.hints}>
              {holdState === 'peek' && <span role="status">Keys work while <Key>{holdLabel}</Key> is held; let go to put it away</span>}
              {holdState === 'latched' && !capsLayer && <span role="status"><Key>{holdLabel}</Key> or <Key>Esc</Key> to stop</span>}
              <span><Key>Tab</Key> project</span>
              <span><Key>Q</Key>–<Key>P</Key> apps</span>
              {controls.length > 0 && <span>{deckKeys.filter(Boolean).map((d, i) => <Key key={i}>{d!.shift ? `⇧${d!.key}` : d!.key}</Key>)}{deckKeys.some(Boolean) ? ' ' : ''}{contextSource === 'page' ? 'next up' : `${contextSource === 'selected' ? 'selected' : 'hovered'}: ${title}`}</span>}
              <span><Key>⇧Q</Key>–<Key>P</Key> doors</span>
              <span><Key>0</Key> map</span>
              <span><Key>~</Key> search</span>
              <span><Key>S</Key> sync</span>
              <span><Key>?</Key> all keys</span>
              {splitShown && <span><Key>\</Key> split</span>}
              {undoLabel && <span><Key>{keymap.islandKeys.undo.toUpperCase()}</Key> undo</span>}
              <span><Key>Esc</Key> put away</span>
            </m.div>
          )}
        </m.div>
      </m.div>
      {capturing && hasCapture && <CaptureSheet start={captureStart} onClose={() => setCapturing(false)} />}
    </nav>
    <ZoneKeyHints show={keys && contextSource !== 'page'} hints={controls.flatMap((c, i) => (deckKeys[i] ? [{ key: deckKeys[i]!.shift ? `⇧${deckKeys[i]!.key}` : deckKeys[i]!.key, label: c.label }] : []))} />
    </>
  );
}
