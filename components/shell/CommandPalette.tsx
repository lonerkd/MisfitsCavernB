'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import { matchChord } from '@/lib/os/chords';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter, usePathname } from 'next/navigation';
import { EDITOR_COMMANDS, sendEditorCommand } from '@/lib/scriptos/editor-commands';
import { Home, FileText, LayoutGrid, MessageSquare, Briefcase, FolderOpen, User, Settings, Search, CornerDownLeft, Film, LogOut, Keyboard, Columns2, Clapperboard, UserRound, MapPin, FileCheck2, ListChecks, MessageSquareText, Users, ShieldCheck, Boxes } from 'lucide-react';
import { splitHref } from '@/lib/split/pane';
import { useProject, useCurrentUser } from '@/lib/os';
import { useSwitchProject } from '@/lib/os/project-switch';
import { shortcuts, matchesShortcut, looksLikeKeys } from '@/lib/os/shortcuts';
import { isMac } from '@/lib/os/chords';
import { supabase } from '@/lib/supabase/client';
import { listScriptsBy } from '@/lib/supabase/scripts';
import { listMediaBy } from '@/lib/supabase/media';
import { awaitOSUser } from '@/lib/os';
import { useFormats } from '@/lib/formats/formats';
import { shapeForProject } from '@/lib/os/studio-sections';
import { HIT_KINDS, boostByPack, hitTarget, searchSuite, searchable, type HitKind, type SearchHit } from '@/lib/search/search';
import { rememberedBoard } from '@/components/studio/media/libraryMemory';
import { writeHint } from '@/lib/story/forms';
import { findHref, paletteModesFor, type FindMode } from '@/lib/references/for-pack';
import { boardCardFor, boardChoices, lastDropBoard, rememberDropBoard, type BoardCardRef, type BoardChoice } from '@/lib/search/to-board';
import { openBoard } from '@/lib/studio/canvas-nav';
import { listBoardChoices } from '@/lib/supabase/board-choices';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';

const FIND_MODE_LABEL: Record<FindMode, string> = { films: 'Films', images: 'Images', videos: 'Clips and videos', wiki: 'Wikipedia', books: 'Books', art: 'Art' };
import { findTools } from '@/lib/search/tools';
import { placeCellHref } from '@/lib/island/places';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { readRecent, rememberCommand, withRecent } from '@/lib/os/recent-commands';
import { withContext } from '@/lib/os/context-commands';
import { studioAddressHref } from '@/lib/os/studio-paths';

const HIT_ICON: Record<HitKind, React.ReactNode> = {
  project: <Film size={16} />, script: <FileText size={16} />, scene: <Clapperboard size={16} />, character: <UserRound size={16} />,
  media: <LayoutGrid size={16} />, location: <MapPin size={16} />, document: <FileCheck2 size={16} />, task: <ListChecks size={16} />,
  note: <MessageSquareText size={16} />, item: <Boxes style={{ width: 'var(--icon-md)', height: 'var(--icon-md)' }} />, job: <Briefcase size={16} />, person: <Users size={16} />,
};

interface Command {
  id: string;
  label: string;
  hint?: string;
  /** A second line: where in the text it matched. */
  detail?: string | null;
  /** Found by the database for this query — not filtered again here. */
  found?: boolean;
  /** Drop on canvas: the card this result makes on one of the open project's boards. */
  drop?: { title: string; card: BoardCardRef };
  icon: React.ReactNode;
  keywords?: string;
  run: () => void;
  group: string;
}

const NO_HITS: SearchHit[] = [];
const BOARD_ICON = <LayoutGrid style={{ width: 'var(--icon-md)', height: 'var(--icon-md)' }} />;

function fuzzy(query: string, text: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  let i = 0;
  for (let j = 0; j < t.length && i < q.length; j++) if (t[j] === q[i]) i++;
  return i === q.length;
}

export default function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const { projects, setActiveProject, activeProject } = useProject();
  const activeId = activeProject?.id ?? null;
  const switchProject = useSwitchProject();
  const { isAdmin } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  // Drop on canvas: the result being put on a board, the boards read for it, and a save in flight.
  const [dropping, setDropping] = useState<{ title: string; card: BoardCardRef } | null>(null);
  const [boardsFor, setBoardsFor] = useState<{ for: object; list: BoardChoice[] } | null>(null);
  const [placing, setPlacing] = useState(false);
  const droppingRef = useRef(dropping);
  useEffect(() => { droppingRef.current = dropping; }, [dropping]);

  const [scripts, setScripts] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  // Everything else you can open, found by the database as you type.
  // Results carry the query they answer: "searching" is any query without them yet.
  const [found, setFound] = useState<{ query: string; hits: SearchHit[] } | null>(null);
  const live = open && searchable(query);
  // The by-kind boost: the open project's results from a layer its pack does not use follow the ones it does.
  const { formats } = useFormats();
  const layers = useMemo(() => shapeForProject(formats, activeProject?.project_type, activeProject?.settings?.packs).layers, [formats, activeProject?.project_type, activeProject?.settings?.packs]);
  const found0 = live && found ? found.hits : NO_HITS;
  const hits = useMemo(() => boostByPack(found0, activeId, layers), [found0, activeId, layers]);
  const searching = live && found?.query !== query;

  useEffect(() => {
    if (!live) return;
    let alive = true;
    const t = setTimeout(() => {
      // Where the person is: the open project's results lead, and its Library board in view leads within it.
      searchSuite(query, 30, undefined, { projectId: activeId, board: activeId ? rememberedBoard(activeId) : null })
        .then((h) => { if (alive) setFound({ query, hits: h }); })
        .catch(() => { if (alive) setFound({ query, hits: [] }); });
    }, 180);
    return () => { alive = false; clearTimeout(t); };
  }, [live, query, activeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Escape steps back out of picking a board before it closes the search.
      if (e.key === 'Escape') { if (droppingRef.current) setDropping(null); else setOpen(false); }
      else if (matchChord(e)?.id === 'palette') { e.preventDefault(); setOpen((o) => !o); }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('mc-open-command-palette', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mc-open-command-palette', onOpen); };
  }, []);

  useOnChange(pathname, () => setOpen(false));

  useOnChange(open, (o) => { if (o) { setQuery(''); setSel(0); setRecent(readRecent()); setDropping(null); } });

  // The open project's boards, read fresh each time a result is about to go on one (another person may have made one).
  useEffect(() => {
    if (!dropping || !activeId) return;
    let alive = true;
    listBoardChoices(activeId).then(
      (list) => { if (alive) setBoardsFor({ for: dropping, list: boardChoices(list, lastDropBoard(activeId)) }); },
      () => { if (alive) { toast('Could not read the project’s boards', 'error'); setDropping(null); } },
    );
    return () => { alive = false; };
  }, [dropping, activeId, toast]);
  const boardList = dropping && boardsFor?.for === dropping ? boardsFor.list : null;

  const placeOn = async (board: BoardChoice) => {
    if (!dropping || !activeId || placing) return;
    setPlacing(true);
    try {
      const user = await awaitOSUser();
      if (!user) throw new Error('Sign in again to add to a board.');
      // The canvas's writes load only when something is dropped, so every page's search stays light.
      const { placeOnBoard } = await import('@/lib/studio/canvas-api');
      await placeOnBoard({ id: board.id, project_id: activeId }, user.id, dropping.card);
      rememberDropBoard(activeId, board.id);
      toast(`Put “${dropping.title}” on ${board.name}`, 'success');
      setOpen(false);
      if (pathname?.startsWith('/studio')) openBoard(board.id);
      else router.push(`${studioAddressHref({ tab: 'library', section: 'boards' })}?board=${board.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not put that on the board', 'error');
    } finally {
      setPlacing(false);
    }
  };

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);

      const fetchData = async () => {
        const user = await awaitOSUser();
        if (!user) return;

        // Search still works on pages and commands if these don't load.
        const [mine, media] = await Promise.all([
          listScriptsBy(user.id, 20).catch(() => null),
          listMediaBy(user.id, 20).catch(() => null),
        ]);
        if (mine) setScripts(mine);
        if (media) setAssets(media);
      };
      fetchData();
    }
  }, [open]);

  const commands = useMemo<Command[]>(() => {
    const go = (path: string) => () => { router.push(path); setOpen(false); };
    const nav: Command[] = [
      { id: 'nav-editor', label: 'Open ScriptOS', hint: writeHint(activeProject?.project_type), icon: <FileText size={16} />, run: go('/editor'), group: 'Navigate', keywords: 'write script screenplay' },
      { id: 'nav-studio', label: 'Open Studio', hint: 'Your project, from idea to release', icon: <LayoutGrid size={16} />, run: go('/studio'), group: 'Navigate', keywords: 'production board schedule' },
      { id: 'nav-home', label: 'Go home', hint: "Your day, what's new, crew, music", icon: <Home size={16} />, run: go('/'), group: 'Navigate', keywords: 'home dashboard today hub news updates newsletter learn guides crew lounge music' },
      { id: 'nav-lounge', label: 'Open Lounge', hint: 'Community feed', icon: <MessageSquare size={16} />, run: go('/lounge'), group: 'Navigate', keywords: 'chat community feed' },
      { id: 'nav-projects', label: 'Open Projects', icon: <FolderOpen size={16} />, run: go('/projects'), group: 'Navigate', keywords: 'films' },
      { id: 'nav-portfolio', label: 'Open Portfolio', icon: <Briefcase size={16} />, run: go('/portfolio'), group: 'Navigate', keywords: 'work showcase' },
      { id: 'nav-portfolios', label: 'Browse Portfolios', hint: 'Creatives who have published their work', icon: <Briefcase size={16} />, run: go('/portfolios'), group: 'Navigate', keywords: 'directory people find creatives artists filmmakers crew work' },
      { id: 'nav-jobs', label: 'Browse Jobs', icon: <Briefcase size={16} />, run: go('/jobs'), group: 'Navigate', keywords: 'casting hire gigs' },
      { id: 'act-split', label: 'Split screen', hint: 'This page and another, side by side (Ctrl \\)', icon: <Columns2 size={16} />, group: 'Navigate', keywords: 'side by side multitask two panes editor studio', run: () => { setOpen(false); router.push(splitHref(window.location.pathname + window.location.search)); } },
      { id: 'nav-profile', label: 'Edit Profile', icon: <User size={16} />, run: go('/profile'), group: 'Account' },
      { id: 'nav-settings', label: 'Open Settings', icon: <Settings size={16} />, run: go('/settings'), group: 'Account', keywords: 'preferences password email' },
      // Only an admin is offered the admin area (the server turns anyone else away from it either way).
      ...(isAdmin ? [{ id: 'nav-admin', label: 'Open Admin', hint: 'Run the platform: people, reports, catalogues', icon: <ShieldCheck size={16} />, run: go('/admin'), group: 'Account', keywords: 'admin moderation users reports support errors' } as Command] : []),
      { id: 'act-shortcuts', label: 'Keyboard shortcuts', icon: <Keyboard size={16} />, group: 'Account', keywords: 'help keys hotkeys', run: () => { setOpen(false); setTimeout(() => window.dispatchEvent(new Event('mc-open-shortcuts')), 60); } },
      { id: 'act-signout', label: 'Sign out', icon: <LogOut size={16} />, group: 'Account', keywords: 'log out logout', run: async () => { setOpen(false); const { forgetThisDevicePush } = await import('@/lib/push/client'); await forgetThisDevicePush(); const { forgetMyCopies } = await import('@/lib/studio/live'); await forgetMyCopies(); await supabase.auth.signOut(); router.replace('/auth'); } },
    ];
    // In the script editor the search also acts on the selection or the caret's line (case, duplicate, wrap, note).
    const editorCmds: Command[] = pathname?.startsWith('/editor')
      ? EDITOR_COMMANDS.map((c): Command => ({
          id: c.id, label: c.label, hint: c.hint, icon: HIT_ICON.script, group: 'Editor', keywords: c.keywords,
          run: () => { setOpen(false); setTimeout(() => sendEditorCommand(c.action), 60); },
        })).concat([{
          id: 'editor-history', label: 'Script history', hint: 'Autosaved versions: compare and restore', icon: HIT_ICON.script, group: 'Editor', keywords: 'versions autosave restore undo earlier draft',
          run: () => { setOpen(false); setTimeout(() => window.dispatchEvent(new Event('cavern:script-history')), 60); },
        }])
      : [];
    const proj: Command[] = projects.map(p => ({
      id: `proj-${p.id}`,
      label: p.title,
      hint: 'Switch project · stays where you are',
      icon: <Film size={16} />,
      group: 'Projects',
      keywords: 'switch open',
      // One project verb, the island row's: switching is not opening.
      run: () => { switchProject(p); setOpen(false); },
    }));

    const scriptCmds: Command[] = scripts.map(s => {
      const projMatch = projects.find(p => p.id === s.project_id);
      return {
        id: `script-${s.id}`,
        label: s.title || 'Untitled Script',
        hint: projMatch ? `Script in ${projMatch.title}` : 'Script',
        icon: <FileText size={16} />,
        group: 'Scripts',
        keywords: 'script screenplay write',
        run: () => {
          if (projMatch) setActiveProject(projMatch);
          // The script picked, not whichever of the project's scripts was open last.
          router.push(`/editor?script=${encodeURIComponent(s.id)}`);
          setOpen(false);
        },
      };
    });

    const assetCmds: Command[] = assets.map(a => {
      const projMatch = projects.find(p => p.id === a.project_id);
      return {
        id: `asset-${a.id}`,
        label: a.title || 'Untitled',
        hint: projMatch ? `Library · ${projMatch.title}` : 'Library',
        icon: HIT_ICON.media,
        group: 'Studio Library',
        keywords: 'asset reference image video file library media',
        run: () => {
          if (projMatch) setActiveProject(projMatch);
          router.push(studioAddressHref({ tab: 'library' }));
          setOpen(false);
        },
      };
    });

    const hitCmds: Command[] = hits.map((h) => {
      const projMatch = h.project_id ? projects.find((p) => p.id === h.project_id) : undefined;
      const target = hitTarget(h);
      return {
        id: `hit-${h.kind}-${h.id}`,
        label: h.title || 'Untitled',
        hint: projMatch && h.kind !== 'project' ? `${HIT_KINDS[h.kind].label} · ${projMatch.title}` : HIT_KINDS[h.kind].label,
        detail: h.detail,
        found: true,
        icon: HIT_ICON[h.kind],
        group: HIT_KINDS[h.kind].group,
        drop: (() => { const card = boardCardFor(h, activeId); return card ? { title: h.title || 'Untitled', card } : undefined; })(),
        run: () => {
          if (target.needsProject && projMatch) setActiveProject(projMatch);
          router.push(target.href);
          setOpen(false);
        },
      };
    });
    // What the database found leads; the quick lists don't repeat it.
    const foundIds = new Set(hits.map((h) => h.id));
    const quick = [...scriptCmds, ...assetCmds].filter((c) => !foundIds.has(c.id.replace(/^(script|asset)-/, '')));
    // References for the words, from the searches the open project's form leads with (a book looks up books, a film films).
    const refCmds: Command[] = live && activeProject
      ? paletteModesFor(activeProject.project_type).map((m) => ({
          id: `ref-${m}`,
          label: `${FIND_MODE_LABEL[m]} for “${query.trim()}”`,
          hint: `References · ${activeProject.title}`,
          found: true,
          icon: <Search style={{ width: 'var(--icon-md)', height: 'var(--icon-md)' }} />,
          group: 'Find references',
          run: () => { router.push(findHref(m, query)); setOpen(false); },
        }))
      : [];
    return [...nav, ...editorCmds, ...hitCmds, ...refCmds, ...proj.filter((c) => !foundIds.has(c.id.replace(/^proj-/, ''))), ...quick];
  }, [projects, router, scripts, assets, hits, setActiveProject, switchProject, isAdmin, live, activeProject, activeId, query, pathname]);

  // Picking a board: the open project's boards (the last one dropped on first), and a way to make one.
  const boardCmds = useMemo<Command[] | null>(() => {
    if (!dropping) return null;
    const group = `Put “${dropping.title}” on a board`;
    const last = activeId ? lastDropBoard(activeId) : null;
    const make: Command = {
      id: 'board-new', label: boardList?.length ? 'Make a new board' : 'This project has no boards yet: make one', hint: 'Library › Boards', icon: BOARD_ICON, group, found: true,
      run: () => { router.push(studioAddressHref({ tab: 'library', section: 'boards' })); setOpen(false); },
    };
    if (!boardList) return [];
    return [
      ...boardList.map((b): Command => ({ id: `board-${b.id}`, label: b.name, hint: b.id === last ? 'Last used' : 'Board', icon: BOARD_ICON, group, found: true, run: () => void placeOn(b) })),
      make,
    ];
  // placeOn reads the state it needs when it runs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropping, boardList, activeId, router]);

  const filtered = useMemo(() => {
    if (boardCmds) return boardCmds;
    // With nothing typed, what was run last leads: opening the search and pressing Enter repeats it.
    const list = query.trim()
      ? commands.filter(c => c.found || fuzzy(query, `${c.label} ${c.keywords || ''} ${c.group}`))
      : withContext(withRecent(commands, recent), pathname);
    // Shortcuts are found by their keys or their name (Ctrl Z, cmd k, caps q, undo): the first few, and Enter opens the panel on them.
    const keys: Command[] = query.trim()
      ? shortcuts(isMac()).filter((x) => matchesShortcut(query, x)).slice(0, 6).map((x, i) => ({
          id: `kb-${i}`, label: x.desc, hint: x.keys, icon: <Keyboard size={16} />, group: 'Shortcuts', found: true,
          run: () => { setOpen(false); setTimeout(() => window.dispatchEvent(new CustomEvent('mc-open-shortcuts', { detail: { query } })), 60); },
        }))
      : [];
    // The tools themselves (Budget, Schedule, Call sheets…), found by name: they lead, in the active project.
    const tools: Command[] = findTools(query).map((t) => ({
      id: `tool-${t.id}`, label: t.label, hint: activeProject ? `Tool · ${activeProject.title}` : 'Tool',
      icon: HIT_ICON.media, group: 'Tools', found: true,
      run: () => { router.push(placeCellHref(t, activeProject?.id ?? null)); setOpen(false); },
    }));
    // Typed like a key press (ctrl z, caps q), the shortcuts lead, so Enter opens the one asked for; otherwise they follow the results.
    return looksLikeKeys(query) ? [...keys, ...tools, ...list.slice(0, 80)] : [...tools, ...list.slice(0, 80), ...keys];
  }, [commands, query, recent, pathname, boardCmds, activeProject, router]);

  const groups = useMemo(() => {
    const m: { group: string; items: Command[] }[] = [];
    for (const c of filtered) {
      let g = m.find(x => x.group === c.group);
      if (!g) { g = { group: c.group, items: [] }; m.push(g); }
      g.items.push(c);
    }
    return m;
  }, [filtered]);

  const run = (c: Command | undefined) => {
    if (!c || placing) return;
    if (!c.id.startsWith('board-')) rememberCommand(c.id);
    c.run();
  };

  // The selection never points past the list (it shrinks as you type).
  const cur = Math.min(sel, Math.max(0, filtered.length - 1));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(filtered.length - 1, cur + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(0, cur - 1)); }
    else if (e.key === 'Enter' && e.shiftKey && !dropping && filtered[cur]?.drop) { e.preventDefault(); setDropping(filtered[cur].drop!); setSel(0); }
    else if (e.key === 'Enter') { e.preventDefault(); run(filtered[cur]); }
  };

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${cur}"]`) as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest' });
  }, [cur]);

  if (pathname === '/auth' || pathname === '/login') return null;

  let flatIdx = -1;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(var(--scrim-rgb), 0.6)', backdropFilter: 'var(--blur-sm)', zIndex: 100000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 'calc(14dvh + var(--mc-safe-top))', paddingLeft: 'calc(12px + var(--mc-safe-left))', paddingRight: 'calc(12px + var(--mc-safe-right))', paddingBottom: 'calc(12px + var(--mc-safe-bottom) + var(--kb, 0px))' }}
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: DUR.base, ease: EASE_EXPO }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-label="Search the suite"
            style={{ width: 'min(560px, 100%)', maxHeight: '100%', display: 'flex', flexDirection: 'column', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: '0 32px 90px rgba(var(--scrim-rgb), 0.7)', overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid var(--hairline)' }}>
              <Search size={16} color="rgba(var(--ink-rgb), 0.4)" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => { setQuery(e.target.value); setSel(0); setDropping(null); }}
                onKeyDown={onKeyDown}
                placeholder="Search your work, people, jobs, pages…"
                aria-label="Search the suite"
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--fg)', fontSize: 14, fontFamily: 'var(--mono)' }}
              />
              <kbd style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 4, padding: '2px 6px' }}>ESC</kbd>
            </div>

            <div ref={listRef} style={{ maxHeight: '52dvh', minHeight: 0, overflowY: 'auto', padding: 8 }}>
              {filtered.length === 0 ? (
                <div role="status" style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--fg-dim)', fontSize: 12, fontFamily: 'var(--mono)' }}>{dropping ? 'Reading the boards…' : searching ? 'Searching…' : `No matches for “${query}”`}</div>
              ) : groups.map(g => (
                <div key={g.group} style={{ marginBottom: 6 }}>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', padding: '6px 10px 4px' }}>{g.group}</div>
                  {g.items.map(c => {
                    flatIdx++;
                    const idx = flatIdx;
                    const active = idx === cur;
                    return (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button
                        data-idx={idx}
                        onMouseEnter={() => setSel(idx)}
                        onClick={() => run(c)}
                        style={{
                          flex: 1, minWidth: 0, width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '9px 10px', borderRadius: 8,
                          background: active ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left',
                          color: active ? 'var(--fg)' : 'rgba(var(--ink-rgb), 0.75)', transition: 'background var(--dur-fast)',
                        }}
                      >
                        <span style={{ color: active ? 'var(--accent)' : 'var(--fg-dim)', display: 'flex' }}>{c.icon}</span>
                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.label}</span>
                          {c.detail && <span style={{ fontSize: 11, color: 'var(--fg-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.detail}</span>}
                        </span>
                        {c.hint && <span style={{ fontSize: 11, color: 'var(--fg-dim)', fontFamily: 'var(--mono)' }}>{c.hint}</span>}
                        {active && <CornerDownLeft size={14} color="rgba(var(--ink-rgb), 0.4)" />}
                      </button>
                      {c.drop && (
                        <Button variant="quiet" size="sm" title="Put it on a board (Shift + Enter)" aria-label={`Put ${c.label} on a board`} onMouseEnter={() => setSel(idx)} onClick={() => { setDropping(c.drop!); setSel(0); inputRef.current?.focus(); }}>
                          To board
                        </Button>
                      )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
