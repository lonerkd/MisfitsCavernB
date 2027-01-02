'use client';

import React, { Suspense, createRef, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ToolMap } from '@/components/island/ToolMap';
import { SplitIsland, type SplitIslandProject } from '@/components/split/SplitIsland';
import { PhonePaneBar } from '@/components/split/PhonePaneBar';
import { IconButton } from '@/components/ui/IconButton';
import { PHONE_QUERY } from '@/lib/os/usePhone';
import { currentPlaceId, recordPlace } from '@/lib/island/places';
import { readKeymapOverrides, resolveKeymap } from '@/lib/island/keymap';
import { ACTIVE_PROJECT_KEY, useProject } from '@/lib/os';
import { SWITCH_PROJECT_EVENT, dropScriptOnSwitch, projectNamedBy, repointHref, type SwitchProjectDetail } from '@/lib/os/project-switch';
import { useFormats } from '@/lib/formats/formats';
import { shapeForProject } from '@/lib/os/studio-sections';
import type { PackShape } from '@/lib/os/pack-shape';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, ChevronDown, Columns2, Maximize2, Rows2, X } from 'lucide-react';
import {
  DEFAULT_LAYOUT, clampRatio, followsActiveProject, projectOf, surfacesFor, isSplitMessage, layoutFromSearch, layoutToSearch, surfaceOf,
  type SplitLayout, type Surface,
} from '@/lib/split/core';
import { useHydrated } from '@/lib/hooks/useSearchParam';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import s from './split.module.css';

type Side = 'a' | 'b';
import { pairOf, writePartner } from '@/lib/split/pair';
import { Button } from '@/components/ui/Button';

const STORE_KEY = 'mc_split_layout';
// The suite's phone shape (lib/os/usePhone): portrait narrow, or a short
// touch screen held sideways. On a phone the split is one pane at a time at
// full width, switched from the thumb bar — never two squeezed panes.
const NARROW = PHONE_QUERY;

/**
 * Two surfaces of the suite side by side — the script beside the Studio, the
 * breakdown beside the schedule, anything beside anything. Each pane is the
 * real page; linked panes follow each other (the script's caret brings the
 * Studio to that scene, and "Open in script" in the Studio moves the script).
 */
export default function SplitPage() {
  return <Suspense fallback={<div className={s.page} aria-busy="true" />}><SplitFromAddress /></Suspense>;
}

/**
 * The query comes from the router, not `window.location`: on a client-side navigation (a Link, Ctrl+\, the island) the new
 * page first renders while the address bar still shows the old page, so reading `location.search` there silently gave the
 * default pair and ignored `?a=&b=`.
 */
function SplitFromAddress() {
  const query = useSearchParams().toString();
  // The layout also comes from this device's memory, so the split itself only renders in the browser.
  return useHydrated() ? <Split search={query ? `?${query}` : ''} /> : <div className={s.page} aria-busy="true" />;
}

/** First load: the address wins; else the last split on this device. */
function initialLayout(search: string): SplitLayout {
  let stored: SplitLayout = DEFAULT_LAYOUT;
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) stored = layoutFromSearch(raw); } catch { /* blocked */ }
  return search ? layoutFromSearch(search, stored) : stored;
}

function Split({ search }: { search: string }) {
  const [first] = useState(() => initialLayout(search));
  const [layout, setLayout] = useState<SplitLayout | null>(first);
  // What each frame was pointed at (changing it navigates the frame) and where it is now.
  const [src, setSrc] = useState<Record<Side, string>>({ a: first.a, b: first.b });
  const [here, setHere] = useState<Record<Side, { href: string; title: string }>>({ a: { href: first.a, title: '' }, b: { href: first.b, title: '' } });
  const [dragging, setDragging] = useState(false);
  const narrow = useMediaQuery(NARROW);
  const [pulse, setPulse] = useState<Side | null>(null);
  // A pane is being typed in (relayed by PaneReporter): on a phone the frame's
  // own chrome steps aside so the keyboard rise never crushes the pane.
  const [typing, setTyping] = useState(false);
  // Linked attention landed in the pane the phone is not showing: its card
  // in the thumb bar carries a dot until it is opened. Never a yank — the
  // pane being worked in keeps the screen.
  const [updated, setUpdated] = useState<Side | null>(null);
  // The pane last worked in: Close exits to it, not always to the first pane.
  const [focused, setFocused] = useState<Side>('a');
  // The split island's two switching surfaces (Map, project list).
  const [mapOpen, setMapOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const { projects, loading: projectsLoading, activeProject, setActiveProject } = useProject();
  // The Studio surfaces follow the active project, so the picker lists them by that project's pack (a hidden tool is not offered).
  const { formats } = useFormats();
  const shape = useMemo(() => shapeForProject(formats, activeProject?.project_type, activeProject?.settings?.packs), [formats, activeProject?.project_type, activeProject?.settings?.packs]);
  const [frames] = useState(() => ({ a: createRef<HTMLIFrameElement>(), b: createRef<HTMLIFrameElement>() }));
  const wrapRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef(false);
  const focusedRef = useRef<Side>('a');
  useEffect(() => { phoneRef.current = narrow; }, [narrow]);
  useEffect(() => { focusedRef.current = focused; }, [focused]);
  const dragRatio = useRef<number | null>(null);


  // Keep the URL and this device's memory in step with the panes.
  useEffect(() => {
    if (!layout) return;
    const search = layoutToSearch({ ...layout, a: here.a.href, b: here.b.href });
    window.history.replaceState(null, '', `/split${search}`);
    try { localStorage.setItem(STORE_KEY, search); } catch { /* blocked */ }
    const pair = pairOf(here.a.href, here.b.href);
    if (pair) { writePartner(pair.projectId, pair.partner); void import('@/lib/os/account-prefs').then((m) => m.rememberPair(pair.projectId, pair.partner)); } // loaded on use: keeps the account-prefs code out of the split page's first load
  }, [layout, here]);

  // Relay between panes. Only same-origin messages from our own two frames.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !isSplitMessage(e.data)) return;
      const from: Side | null = e.source === frames.a.current?.contentWindow ? 'a' : e.source === frames.b.current?.contentWindow ? 'b' : null;
      if (!from) return;
      const msg = e.data;
      if (msg.type === 'typing') { setTyping(msg.typing); return; }
      if (msg.type === 'navigated') {
        setHere((h) => (h[from].href === msg.href && h[from].title === msg.title ? h : { ...h, [from]: { href: msg.href, title: msg.title } }));
        return;
      }
      if (msg.type === 'chord') {
        // The island's switching verbs relayed from a pane: the split island answers.
        if (msg.id === 'map') { setProjectOpen(false); setMapOpen((v) => !v); }
        else if (msg.id === 'project') { setMapOpen(false); setProjectOpen((v) => !v); }
        else window.dispatchEvent(new Event(msg.id === 'palette' ? 'mc-open-command-palette' : 'mc-open-shortcuts'));
        return;
      }
      if (msg.type === 'open-beside') {
        const other: Side = from === 'a' ? 'b' : 'a';
        setSrc((v) => ({ ...v, [other]: msg.href }));
        setHere((h) => ({ ...h, [other]: { href: msg.href, title: '' } }));
        setPulse(other);
        // An explicit open-beside is a request to look: on a phone the new
        // pane takes the screen (on a desk both are already showing).
        if (phoneRef.current) { setFocused(other); setUpdated(null); }
        return;
      }
      // Identity sync is not attention sync: which script is open lands in
      // the other pane whether or not the panes are linked, like
      // open-beside. Linked governs only scene attention below.
      if (msg.type === 'open-script') {
        const to: Side = from === 'a' ? 'b' : 'a';
        frames[to].current?.contentWindow?.postMessage(msg, window.location.origin);
        setPulse(to);
        return;
      }
      if (!layout?.linked) return;
      const to: Side = from === 'a' ? 'b' : 'a';
      frames[to].current?.contentWindow?.postMessage(msg, window.location.origin);
      setPulse(to);
      if (phoneRef.current && focusedRef.current !== to) setUpdated(to);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [frames, layout?.linked]);

  // Clicks inside a frame never reach this page; the frame taking focus blurs
  // the parent window with the frame as its active element — that is the pane
  // being worked in.
  useEffect(() => {
    const onBlur = () => {
      const el = document.activeElement;
      if (el === frames.a.current) setFocused('a');
      else if (el === frames.b.current) setFocused('b');
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [frames]);

  // Caps+0 / Caps+Tab on the split page itself: the same switching verbs
  // the island answers everywhere else (a pane relays its own — PaneShell).
  // Never while typing in the Map's filter: there letters are letters, Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (typeof e.getModifierState !== 'function' || !e.getModifierState('CapsLock')) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const key = e.key.toLowerCase();
      const verbs = resolveKeymap(readKeymapOverrides()).islandKeys;
      if (key === verbs.map) { e.preventDefault(); setProjectOpen(false); setMapOpen((v) => !v); }
      else if (key === verbs.project && !e.shiftKey) { e.preventDefault(); setMapOpen(false); setProjectOpen((v) => !v); }
      else if (key === 'escape') { setMapOpen(false); setProjectOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Standing in a place records it in the bounce ring, focused pane included.
  const focusedPlaceEarly = (() => {
    const [path, search = ''] = here[focused].href.split('?');
    return currentPlaceId(path, search ? `?${search}` : '');
  })();
  useEffect(() => { if (focusedPlaceEarly) recordPlace(focusedPlaceEarly); }, [focusedPlaceEarly]);

  useEffect(() => {
    if (!pulse) return;
    const t = setTimeout(() => setPulse(null), 700);
    return () => clearTimeout(t);
  }, [pulse]);

  const update = useCallback((patch: Partial<SplitLayout>) => setLayout((l) => (l ? { ...l, ...patch } : l)), []);

  // One project verb (3.67 slice 5): a project switch moves both panes
  // together. A pane whose address names a project is re-pointed at the new
  // one, keeping its place; a pane that names none (the script, the Studio)
  // already follows the active project by itself (lib/os/boot).
  const hereRef = useRef(here);
  useLayoutEffect(() => { hereRef.current = here; });
  const pointedAt = useRef<string | null>(null);
  useEffect(() => { if (pointedAt.current === null && activeProject?.id) pointedAt.current = activeProject.id; }, [activeProject?.id]);
  const repointPanes = useCallback((toId: string) => {
    const cur = hereRef.current;
    // An editor pane holds a script of the old project in its address; on a real change of project it opens the new one's own.
    const changed = pointedAt.current !== toId;
    pointedAt.current = toId;
    const pane = (href: string) => repointHref(href, toId) ?? (changed ? dropScriptOnSwitch(href) : null);
    const next = { a: pane(cur.a.href), b: pane(cur.b.href) };
    if (!next.a && !next.b) return;
    setSrc((v) => ({ a: next.a ?? v.a, b: next.b ?? v.b }));
    setHere((h) => ({ a: next.a ? { href: next.a, title: '' } : h.a, b: next.b ? { href: next.b, title: '' } : h.b }));
  }, []);
  // The palette (opened here, or relayed from a pane) switches project through
  // the same verb: on this page the split answers it, never by leaving the split.
  useEffect(() => {
    const onSwitch = (e: Event) => {
      const id = (e as CustomEvent<SwitchProjectDetail>).detail?.id;
      if (!id) return;
      e.preventDefault();
      const proj = projects.find((x) => x.id === id);
      if (proj) setActiveProject(proj);
      repointPanes(id);
    };
    window.addEventListener(SWITCH_PROJECT_EVENT, onSwitch);
    return () => window.removeEventListener(SWITCH_PROJECT_EVENT, onSwitch);
  }, [projects, setActiveProject, repointPanes]);
  // A switch made inside a pane (or another tab) reaches this page as the
  // shared active project changing: both panes follow it too.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_PROJECT_KEY && e.newValue) repointPanes(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [repointPanes]);

  const ratioAt = (clientX: number, clientY: number) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box || !layout) return 0.5;
    const column = !narrow && layout.orientation === 'column';
    return clampRatio(column ? (clientY - box.top) / box.height : (clientX - box.left) / box.width);
  };

  if (!layout) return <div className={s.page} aria-busy="true" />;

  const column = !narrow && layout.orientation === 'column';
  const open = (side: Side, href: string) => {
    if (href === here[side].href) return;
    setSrc((v) => ({ ...v, [side]: href }));
    setHere((h) => ({ ...h, [side]: { href, title: '' } }));
  };
  const swap = () => {
    setSrc({ a: here.b.href, b: here.a.href });
    setHere({ a: here.b, b: here.a });
    // On a phone the surface being read stays on screen; it just changed sides.
    if (narrow) setFocused((f) => (f === 'a' ? 'b' : 'a'));
    setUpdated(null);
  };
  const full = (side: Side) => { window.location.assign(here[side].href); };
  const pct = Math.round(layout.ratio * 100);

  // The split island acts on the focused pane: the Map's Enter navigates it,
  // Shift+Enter sends the place to the other pane; picking a project keeps
  // the focused pane's surface and re-points it at that project (or opens
  // the project's hub when the pane names no project).
  const other: Side = focused === 'a' ? 'b' : 'a';
  const focusedHref = here[focused].href;
  const [focusedPath, focusedSearch = ''] = focusedHref.split('?');
  const focusedPlace = currentPlaceId(focusedPath, focusedSearch ? `?${focusedSearch}` : '');
  const islandProjectId = projectOf(focusedHref) ?? projectOf(here[other].href) ?? activeProject?.id ?? null;
  const goFocused = (href: string) => { open(focused, href); };
  const goOther = (href: string) => { open(other, href); setPulse(other); if (narrow) { setFocused(other); setUpdated(null); } };
  const pickProject = (proj: SplitIslandProject) => {
    const full_ = projects.find((x) => x.id === proj.id);
    if (full_) setActiveProject(full_);
    repointPanes(proj.id);
  };

  // The pane bar names where a pane is — its place and the project it works
  // in — never its address.
  const projectTitleOf = (href: string): string | null => {
    const id = projectNamedBy(href) ?? (followsActiveProject(href) ? activeProject?.id ?? null : null);
    return id ? projects.find((p) => p.id === id)?.title ?? null : null;
  };

  // A drag resizes two framed pages. Committing every move to state re-rendered both of them per
  // pointer move and rewrote the address and storage with it — the page died under the drag, on the
  // phone and at a desk alike (the owner, Nov 26, 2026). The move only paints: the wrap's grid is
  // set directly, and the ratio is committed once, when the drag ends.
  const paintDrag = (r: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const p = Math.round(r * 100);
    if (column) wrap.style.gridTemplateRows = `${p}fr 10px ${100 - p}fr`;
    else wrap.style.gridTemplateColumns = `${p}fr 10px ${100 - p}fr`;
  };
  const finishDrag = () => {
    setDragging(false);
    if (dragRatio.current != null) { update({ ratio: dragRatio.current }); dragRatio.current = null; }
  };


  return (
    <div className={`${s.page} ${narrow ? s.phone : ''} ${narrow && typing ? s.typing : ''}`} data-split-phone={narrow || undefined}>
      <header className={s.bar}>
        <span className={s.brand}><Columns2 size={14} aria-hidden /> Split screen</span>
        {!narrow && (<div className={s.tools} role="toolbar" aria-label="Split screen">
          <Button variant="bare" type="button" className={s.tool} onClick={() => update({ orientation: layout.orientation === 'row' ? 'column' : 'row' })} disabled={narrow}
            aria-label={layout.orientation === 'row' ? 'Stack the panes' : 'Put the panes side by side'}>
            {layout.orientation === 'row' ? <Rows2 size={14} aria-hidden /> : <Columns2 size={14} aria-hidden />}
            <span>{layout.orientation === 'row' ? 'Stack' : 'Side by side'}</span>
          </Button>
          <Button variant="bare" type="button" className={s.tool} onClick={swap} aria-label="Swap the panes"><ArrowLeftRight size={14} aria-hidden /><span>Swap</span></Button>
          {/* Linked lives on the split island now, as the disc (3.69 slice 3). */}
          <Button variant="bare" type="button" className={s.tool} onClick={() => full(focused)} aria-label="Close split screen"><X size={14} aria-hidden /><span>Close</span></Button>
        </div>)}
      </header>

      <div ref={wrapRef} className={`${s.panes} ${column ? s.column : s.row} ${dragging ? s.dragging : ''}`}
        style={narrow ? undefined : { gridTemplateColumns: column ? undefined : `${pct}fr 10px ${100 - pct}fr`, gridTemplateRows: column ? `${pct}fr 10px ${100 - pct}fr` : undefined }}>
        {(['a', 'b'] as Side[]).map((side, i) => (
          <React.Fragment key={side}>
            {i === 1 && !narrow && (
              <div
                role="separator"
                data-cursor="resize"
                tabIndex={0}
                aria-label="Resize the panes"
                aria-orientation={column ? 'horizontal' : 'vertical'}
                aria-valuemin={20}
                aria-valuemax={80}
                aria-valuenow={pct}
                aria-valuetext={`First pane ${pct}%`}
                className={s.divider}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dragRatio.current = layout.ratio; setDragging(true); }}
                onPointerMove={(e) => {
                  if (!dragging) return;
                  const r = ratioAt(e.clientX, e.clientY);
                  dragRatio.current = r;
                  paintDrag(r);
                  e.currentTarget.setAttribute('aria-valuenow', String(Math.round(r * 100)));
                }}
                onPointerUp={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); finishDrag(); }}
                onPointerCancel={() => finishDrag()}
                onDoubleClick={() => update({ ratio: 0.5 })}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 0.1 : 0.05;
                  const next = { ArrowLeft: -step, ArrowUp: -step, ArrowRight: step, ArrowDown: step } as Record<string, number>;
                  if (e.key in next) { e.preventDefault(); update({ ratio: clampRatio(layout.ratio + next[e.key]) }); }
                  else if (e.key === 'Home') { e.preventDefault(); update({ ratio: 0.2 }); }
                  else if (e.key === 'End') { e.preventDefault(); update({ ratio: 0.8 }); }
                  else if (e.key === 'Enter') { e.preventDefault(); update({ ratio: 0.5 }); }
                }}
              >
                <span className={s.grip} aria-hidden />
              </div>
            )}
            <section className={`${s.pane} ${pulse === side ? s.pulse : ''} ${narrow && focused !== side ? s.paneHidden : ''}`}
              data-pane-side={side}
              data-focused={focused === side || undefined}
              onPointerDown={() => setFocused(side)} onFocus={() => setFocused(side)}
              aria-label={`${i === 0 ? 'First' : 'Second'} pane: ${surfaceOf(here[side].href)?.label ?? here[side].title ?? 'page'}`}>
              <PaneBar
                current={here[side].href}
                title={here[side].title}
                projectTitle={projectTitleOf(here[side].href)}
                projectId={projectOf(here.a.href) ?? projectOf(here.b.href)}
                shape={shape}
                onPick={(sf) => open(side, sf.href)}
                onFull={() => full(side)}
                onClose={() => full(side === 'a' ? 'b' : 'a')}
              />
              <iframe
                ref={frames[side]}
                className={s.frame}
                src={src[side]}
                title={`${i === 0 ? 'First' : 'Second'} pane — ${surfaceOf(here[side].href)?.label ?? 'page'}`}
              />
            </section>
          </React.Fragment>
        ))}
      </div>

      <AnimatePresence>
        {mapOpen && (
          <ToolMap
            current={focusedPlace}
            projectId={islandProjectId}
            compact={narrow}
            onGo={goFocused}
            onGoBeside={goOther}
            onClose={() => setMapOpen(false)}
          />
        )}
      </AnimatePresence>
      <div className={narrow ? s.phoneFoot : undefined}>
      <SplitIsland
        phone={narrow}
        linked={layout.linked}
        onLinked={(next) => update({ linked: next })}
        projects={projects}
        projectsLoading={projectsLoading}
        activeProjectId={islandProjectId}
        focusedLabel={surfaceOf(focusedHref)?.label ?? 'page'}
        mapOpen={mapOpen}
        onToggleMap={() => { setProjectOpen(false); setMapOpen((v) => !v); }}
        projectOpen={projectOpen}
        onProjectOpenChange={setProjectOpen}
        onPickProject={pickProject}
      />
      {narrow && (
        <PhonePaneBar
          panes={(['a', 'b'] as Side[]).map((side) => ({
            side,
            label: surfaceOf(here[side].href)?.label ?? (here[side].title.replace(/ — The Cavern.*$/, '') || 'Page'),
            projectTitle: projectTitleOf(here[side].href),
            updated: updated === side,
          }))}
          active={focused}
          onSelect={(side) => { setFocused(side); if (updated === side) setUpdated(null); }}
          onSwap={swap}
          onClose={() => full(focused)}
        />
      )}
      </div>
    </div>
  );
}

function PaneBar({ current, title, projectTitle, projectId, shape, onPick, onFull, onClose }: {
  current: string;
  title: string;
  /** The project this pane works in, by name. */
  projectTitle: string | null;
  projectId: string | null;
  shape: PackShape;
  onPick: (surface: Surface) => void;
  onFull: () => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const here = surfaceOf(current);
  const surfaces = surfacesFor(projectId, shape);
  const groups = Array.from(new Set(surfaces.map((x) => x.group)));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    menuRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"], button')?.focus();
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className={s.paneBar}>
      <div className={s.pickWrap}>
        <Button variant="bare" ref={btnRef} type="button" className={s.pick} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
          {here?.label ?? (title.replace(/ — The Cavern.*$/, '') || 'Page')} <ChevronDown size={12} aria-hidden />
        </Button>
        {open && (
          <div ref={menuRef} className={s.menu} role="dialog" aria-label="Show in this pane">
            {groups.map((g) => (
              <div key={g} className={s.menuGroup}>
                <div className={s.menuHead}>{g}</div>
                <div className={s.menuItems}>
                  {surfaces.filter((x) => x.group === g).map((x) => (
                    <Button variant="bare" key={x.id} type="button" className={`${s.menuItem} ${here?.id === x.id ? s.menuItemOn : ''}`} aria-pressed={here?.id === x.id}
                      onClick={() => { onPick(x); setOpen(false); }}>
                      {x.label}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <span className={s.where} data-pane-project>{projectTitle ? `in ${projectTitle}` : ''}</span>
      <IconButton className={s.icon} onClick={onFull} label="Open this pane full screen" title="Full screen"><Maximize2 size={14} aria-hidden /></IconButton>
      <IconButton className={s.icon} onClick={onClose} label="Close this pane"><X size={14} aria-hidden /></IconButton>
    </div>
  );
}
