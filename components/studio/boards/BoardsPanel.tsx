'use client';

// Mood boards (Studio > Library): boards as objects of their own, each the project's canvas. A card is a library item,
// a note, any thing the project keeps (a scene, a character, a place, a track, a guest…) or a person; a line between two
// cards is a link in the project's graph; frames group cards; "Branch from here" starts a board from one thing and its
// links, with a way back and "Fold back in" (BACKLOG 3.80, workstream D). Everything here is saved: a board, its cards,
// where they sit, how big they are. Positions are percentages of the board, so it looks the same on any screen and
// prints the same.

import { undoableDelete } from '@/lib/os/undo-rows';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { printHtmlString } from '@/lib/print/print';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { MapPin, ImagePlus, Link2, Palette, Printer, StickyNote, Trash2, ArrowUpToLine, LayoutGrid, Search, ChevronUp, ChevronDown, X, Presentation, Boxes, Users, Spline, Frame, GitBranch, CornerUpLeft, Merge, ZoomIn, ZoomOut } from 'lucide-react';
import { saveVersion } from '@/lib/review/versions';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { StageHint } from '@/components/progress/StageHint';
import { useToast } from '@/components/ui/Toast';
import { PrintSuiteDialog } from '@/components/ui/PrintSuiteDialog';
import { useConfirm } from '@/components/ui/Confirm';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { useCanShape } from '@/lib/brief';
import {
  BOARD_ACCESS, BOARD_ACCESS_INFO, BOARD_TEMPLATES, SHARE_EXPIRY_CHOICES, SIZES, TEMPLATE_INFO, boardShareUrl, canEditBoard, clampPoint, dominantColours, isBoardAccess, mediaSrc, numberPins, pinPoint,
  shareExpiryState, studio, useMoodBoardItems, useMoodBoardPins, useMoodBoards, useSignedUrls,
  type BoardTemplate, type MoodBoard, type MoodBoardItem, type MoodBoardPin, type MoodBoardShare,
} from '@/lib/studio';
import { highlightSegments, matchCards, matchLabel, stepMatch } from '@/lib/studio/board-search';
import { toSlides } from '@/lib/studio/board-slides';
import { boardPrintHtml } from '@/lib/studio/boards-print';
import { useStudio } from '../StudioContext';
import { UnstuckPanel } from '@/components/craft/UnstuckPanel';
import { attach, detach, kindName, useEntities, useLinks } from '@/lib/film/links';
import { addBoardGroup, addBoardPeople, addBoardThings, branchBoard, foldBranch, noteToIdea, removeBoardGroup, reopenBranch, setCardGroup, moveCards, updateBoardGroup, useMoodBoardGroups } from '@/lib/studio/canvas-api';
import { boardLines, branchSeed, branchesOf, cardCentre, foldPlan, frameAround, groupAt, moveFrameTree, nestedFrames, nodeOf, placeCandidates, trailOf, type GroupRow } from '@/lib/studio/canvas';
import { readZoom, saveZoom, scrollAfterZoom, zoomIn, zoomLabel, zoomOut, ZOOM_MAX, ZOOM_MIN } from '@/lib/studio/canvas-zoom';
import { OPEN_BOARD_EVENT, boardOfAddress } from '@/lib/studio/canvas-nav';
import { getProjectTeam, type TeamMember } from '@/lib/supabase/crew-management';
import { useBoardEditors } from '@/lib/studio/boardEditors';
import { BoardEditors } from './BoardEditors';
import { ThingCard, PersonCard } from '@/components/boards/ThingCard';
import { BoardFrames, BoardLines } from './CanvasLayers';
import { ErrorBar } from '../ui';
import { MediaThumbVisual } from '../media/MediaThumb';
import { MediaPicker } from '../media/MediaPicker';
import { PillZone } from '@/components/island/PillZone';
import s from '../studio.module.css';
import b from './boards.module.css';
import { PlainButton } from '@/components/ui/PlainButton';

// The presenter is loaded when it is first opened, so the Studio's bundle does not carry it.
const BoardSlideshow = lazyPanel(() => import('@/components/boards/BoardSlideshow').then((m) => m.default));

/** `text` with the words of the search marked. */
function Hl({ text, query }: { text: string; query: string }) {
  return <>{highlightSegments(text, query).map((p, n) => (p.hit ? <mark key={n} className={b.hit}>{p.text}</mark> : <React.Fragment key={n}>{p.text}</React.Fragment>))}</>;
}

const errMessage = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

type Patch = Partial<Pick<MoodBoardItem, 'x' | 'y' | 'w' | 'z' | 'note'>>;

async function paletteOf(srcs: string[]): Promise<string[]> {
  const all: number[] = [];
  for (const src of srcs.slice(0, 6)) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('image')); img.src = src; });
      const c = document.createElement('canvas');
      c.width = 48; c.height = 48;
      const ctx = c.getContext('2d');
      if (!ctx) continue;
      ctx.drawImage(img, 0, 0, 48, 48);
      all.push(...ctx.getImageData(0, 0, 48, 48).data);
    } catch { /* an image that will not load adds nothing to the palette */ }
  }
  return dominantColours(all, 6);
}

export function BoardsPanel() {
  const { project, userId, media, isOwner, openCard } = useStudio();
  const canShape = useCanShape(project.id, isOwner);
  const { toast } = useToast();
  const confirm = useConfirm();
  const boards = useMoodBoards(project.id);
  const items = useMoodBoardItems(project.id);
  const pins = useMoodBoardPins(project.id);
  const groups = useMoodBoardGroups(project.id);
  const entities = useEntities(project.id);
  const links = useLinks(project.id);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [placing, setPlacing] = useState<'things' | 'people' | null>(null);
  const [placeQuery, setPlaceQuery] = useState('');
  const [linkMode, setLinkMode] = useState(false);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [frameDrag, setFrameDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [draftPin, setDraftPin] = useState<{ itemId: string; x: number; y: number; text: string; crewOnly?: boolean } | null>(null);
  // A pin being dragged to a new spot on its card (a lead's or an editor's); saved once, when it is let go.
  const [pinDrag, setPinDrag] = useState<{ id: string; x: number; y: number; startX: number; startY: number; moved: boolean } | null>(null);
  const [pinEdit, setPinEdit] = useState<{ id: string; text: string } | null>(null);
  const [expiryDays, setExpiryDays] = useState<number | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [noting, setNoting] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [newName, setNewName] = useState('');
  const [newTemplate, setNewTemplate] = useState<BoardTemplate>('free');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  // The board can be zoomed in and panned (a view preference of this device; nothing saved moves).
  const [zoom, setZoomState] = useState(() => (typeof window === 'undefined' ? ZOOM_MIN : readZoom()));
  const setZoom = (next: number) => {
    const v = viewRef.current;
    const before = v?.scrollWidth ?? 0;
    setZoomState(next);
    saveZoom(next);
    requestAnimationFrame(() => {
      const el = viewRef.current;
      if (!el || !v) return;
      el.scrollLeft = scrollAfterZoom(v.scrollLeft, v.clientWidth, before, el.scrollWidth);
      el.scrollTop = scrollAfterZoom(v.scrollTop, v.clientHeight, v.scrollHeight, el.scrollHeight);
    });
  };
  // Dragging the empty board pans it when it is zoomed in (a mouse or a pen; a finger scrolls the window itself).
  const panFrom = (e: React.PointerEvent) => {
    const v = viewRef.current;
    if (!v || zoom <= 1 || e.pointerType === 'touch' || e.target !== e.currentTarget || e.button !== 0) return;
    const sx = e.clientX, sy = e.clientY, l = v.scrollLeft, t = v.scrollTop;
    const move = (ev: PointerEvent) => { v.scrollLeft = l - (ev.clientX - sx); v.scrollTop = t - (ev.clientY - sy); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const [shareOpen, setShareOpen] = useState(false);
  const [share, setShare] = useState<{ boardId: string; row: MoodBoardShare | null } | null>(null);
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState(-1);
  const [presenting, setPresenting] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // The tabs are the boards nobody branched from; a branch is reached from its board (the trail and the branch list).
  const topBoards = useMemo(() => boards.rows.filter((r) => !r.parent_board_id || !boards.rows.some((x) => x.id === r.parent_board_id)), [boards.rows]);
  const active: MoodBoard | undefined = boards.rows.find((r) => r.id === activeId) ?? topBoards[0] ?? boards.rows[0];
  const boardItems = useMemo(() => items.rows.filter((i) => i.board_id === active?.id), [items.rows, active?.id]);
  const trail = useMemo(() => (active ? trailOf(active, boards.rows) : []), [active, boards.rows]);
  const parent = trail.length > 1 ? trail[trail.length - 2] : null;
  const branches = useMemo(() => (active ? branchesOf(active.id, boards.rows) : []), [active, boards.rows]);
  const boardGroups = useMemo(() => groups.rows.filter((g) => g.board_id === active?.id), [groups.rows, active?.id]);
  const entityById = useMemo(() => new Map(entities.rows.map((e) => [e.id, e])), [entities.rows]);
  const teamById = useMemo(() => new Map(team.map((t) => [t.id, t])), [team]);
  const lines = useMemo(() => boardLines(boardItems, links.rows), [boardItems, links.rows]);
  const onBoardNodes = useMemo(() => new Set(boardItems.map(nodeOf).filter((x): x is string => !!x)), [boardItems]);
  const candidates = useMemo(() => (placing === 'things' ? placeCandidates(entities.rows, onBoardNodes, placeQuery) : []), [placing, entities.rows, onBoardNodes, placeQuery]);
  /** What a card says it is, in words: a thing's kind and name, a person's name, a note's text, a library item's title. */
  const thingText = useCallback((i: MoodBoardItem): string | null => {
    if (i.entity_id) { const e = entityById.get(i.entity_id); return e ? `${kindName(e.kind)}: ${e.label}` : 'Removed'; }
    if (i.person_id) return teamById.get(i.person_id)?.name ?? 'Someone on the project';
    return null;
  }, [entityById, teamById]);

  // The people on the project, for person cards (read once; a person card of someone who left still shows their profile id's name when known).
  const creatorId = project.creator_id;
  useEffect(() => {
    let alive = true;
    getProjectTeam(project.id, creatorId).then((t) => { if (alive) setTeam(t); }, () => { /* person cards then say "Someone on the project" */ });
    return () => { alive = false; };
  }, [project.id, creatorId]);

  // A board asked for by the address (?board=, from a card's "Branch from here" or a link), now and on back and forward.
  useEffect(() => {
    const read = () => { const id = boardOfAddress(window.location.search); if (id) setActiveId(id); };
    const heard = (e: Event) => { const id = (e as CustomEvent<string>).detail; if (id) { setActiveId(id); void boards.reload(); void items.reload(); } };
    read();
    window.addEventListener('popstate', read);
    window.addEventListener(OPEN_BOARD_EVENT, heard);
    return () => { window.removeEventListener('popstate', read); window.removeEventListener(OPEN_BOARD_EVENT, heard); };
  // boards and items are stable hooks; reading them again once is enough
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const boardEditors = useBoardEditors(project.id, userId);
  const canEdit = active ? canEditBoard(active.access, canShape, boardEditors.grantedBoards.has(active.id)) : true;
  const itemIds = useMemo(() => new Set(boardItems.map((i) => i.id)), [boardItems]);
  const pinsByItem = useMemo(() => {
    const m = new Map<string, Array<MoodBoardPin & { n: number }>>();
    const byItem = new Map<string, MoodBoardPin[]>();
    for (const p of pins.rows) if (itemIds.has(p.item_id)) byItem.set(p.item_id, [...(byItem.get(p.item_id) ?? []), p]);
    for (const [id, list] of byItem) m.set(id, numberPins(list));
    return m;
  }, [pins.rows, itemIds]);
  const mediaById = useMemo(() => new Map(media.rows.map((m) => [m.id, m])), [media.rows]);
  const signed = useSignedUrls(boardItems.map((i) => { const m = i.media_id ? mediaById.get(i.media_id) : null; return m && (m.kind === 'image' || m.kind === 'video') ? m.storage_path : null; }));
  const srcOf = useCallback((i: MoodBoardItem) => { const m = i.media_id ? mediaById.get(i.media_id) : null; return m ? mediaSrc(m, signed) : null; }, [mediaById, signed]);

  // Search within the board: the cards that match, in reading order; the others are hidden while a search is on.
  const found = useMemo(() => matchCards(boardItems.map((i) => {
    const m = i.media_id ? mediaById.get(i.media_id) : undefined;
    return { id: i.id, x: i.x, y: i.y, note: i.note ?? thingText(i), media: m ? { title: m.title, kind: m.kind, notes: m.notes, board: m.board, external_url: m.external_url } : null };
  }), query), [boardItems, mediaById, query, thingText]);
  const matchIds = useMemo(() => found.matches.map((m) => m.id), [found.matches]);
  const matchById = useMemo(() => new Map(found.matches.map((m) => [m.id, m])), [found.matches]);
  const goMatch = (dir: 1 | -1) => {
    const next = stepMatch(current, matchIds.length, dir);
    setCurrent(next);
    const el = next >= 0 ? canvasRef.current?.querySelector<HTMLElement>(`[data-card-id="${matchIds[next]}"]`) : null;
    if (el) {
      el.scrollIntoView?.({ block: 'center', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el.focus({ preventScroll: true });
    }
  };
  const changeQuery = (v: string) => { setQuery(v); setCurrent(-1); };
  const slides = useMemo(() => toSlides(boardItems.map((i) => {
    const m = i.media_id ? mediaById.get(i.media_id) : undefined;
    const e = i.entity_id ? entityById.get(i.entity_id) : undefined;
    const thing = e ? { kind: kindName(e.kind), label: e.label } : i.person_id ? { kind: 'Person', label: teamById.get(i.person_id)?.name ?? 'Someone on the project' } : undefined;
    return { id: i.id, x: i.x, y: i.y, note: i.note, thing, media: m ? { kind: m.kind, title: m.title, notes: m.notes, external_url: m.external_url } : null, src: srcOf(i), pins: pinsByItem.get(i.id) };
  })), [boardItems, mediaById, srcOf, pinsByItem, entityById, teamById]);

  // The link belongs to people who shape the project: it is read only when the panel is opened.
  const shareBoardId = canShape && shareOpen ? active?.id ?? null : null;
  useEffect(() => {
    if (!shareBoardId) return;
    let alive = true;
    studio.getBoardShare(shareBoardId).then((row) => { if (alive) setShare({ boardId: shareBoardId, row }); }, (e) => { if (alive) toast(errMessage(e, 'Could not read the board link'), 'error'); });
    return () => { alive = false; };
  }, [shareBoardId, toast]);
  const currentShare = share && share.boardId === active?.id ? share.row : undefined;

  const [palette, setPalette] = useState<{ key: string; colours: string[] } | null>(null);
  const imageSrcs = useMemo(() => boardItems.filter((i) => i.media_id && mediaById.get(i.media_id)?.kind === 'image').map(srcOf).filter((x): x is string => !!x), [boardItems, mediaById, srcOf]);
  const paletteKey = imageSrcs.join('|');
  useEffect(() => {
    if (!paletteKey) return;
    let alive = true;
    void paletteOf(paletteKey.split('|')).then((colours) => { if (alive) setPalette({ key: paletteKey, colours }); });
    return () => { alive = false; };
  }, [paletteKey]);
  const colours = palette?.key === paletteKey ? palette.colours : [];

  const run = async <T,>(what: () => Promise<T>, fallback: string): Promise<T | null> => {
    try { return await what(); } catch (e) {
      toast(errMessage(e, fallback), 'error');
      // A write refused here is often a board whose access changed under us: a board made private stops reaching a member
      // over Realtime once row security hides it, so the controls would stay until a reload. Read the boards again now.
      void Promise.all([boards.reload(), items.reload(), pins.reload(), groups.reload(), links.reload()]);
      return null;
    }
  };

  // A numbered version of the board as it is now (its cards, frames and pins), to compare and to send for notes from Share › Review.
  const saveBoardVersion = async (board: MoodBoard) => {
    setSavingVersion(true);
    const error = await saveVersion(project.id, { kind: 'board', id: board.id }, '');
    setSavingVersion(false);
    if (error) { toast(`Could not save a version: ${error}`, 'error'); return; }
    toast('Version saved. Compare it or send it for notes in Share › Review.', 'success');
  };
  const createBoard = async () => {
    const made = await run(() => studio.createMoodBoard(project.id, userId, newName, newTemplate), 'Could not make the board');
    if (!made) return;
    boards.upsertLocal(made.board);
    made.items.forEach((i) => items.upsertLocal(i));
    setActiveId(made.board.id);
    setNewName('');
    setNewTemplate('free');
  };

  const removeBoard = async (board: MoodBoard) => {
    if (!(await confirm(`Delete "${board.name}" and everything on it? The library items stay. Ctrl/⌘ Z brings the board and its items back (a share link stays closed).`))) return;
    if (await run(() => undoableDelete({ label: `Deleted the board “${board.name}”`, sources: [{ table: 'mood_boards', column: 'id', value: board.id }, { table: 'mood_board_groups', column: 'board_id', value: board.id }, { table: 'mood_board_items', column: 'board_id', value: board.id }, { table: 'mood_board_pins', column: 'item_id', fromTable: 'mood_board_items' }], remove: () => studio.deleteMoodBoard(board.id), after: async () => { await Promise.all([boards.reload(), items.reload(), pins.reload(), groups.reload()]); setActiveId(board.id); }, redoAfter: () => { boards.removeLocal(board.id); boardItems.forEach((i) => items.removeLocal(i.id)); setActiveId((cur) => (cur === board.id ? null : cur)); } }).then(() => true), 'Could not delete the board')) {
      boards.removeLocal(board.id);
      boardItems.forEach((i) => items.removeLocal(i.id));
      setActiveId(null);
    }
  };

  const rename = async (board: MoodBoard, name: string) => {
    setRenaming(null);
    if (!name.trim() || name.trim() === board.name) return;
    const row = await run(() => studio.renameMoodBoard(board.id, name), 'Could not rename the board');
    if (row) boards.upsertLocal(row);
  };

  const addMedia = async (ids: string[]) => {
    if (!active) return;
    const rows = await studio.addBoardMedia(active, userId, ids, boardItems);
    rows.forEach((r) => items.upsertLocal(r));
  };

  const addNote = async () => {
    if (!active) return;
    const row = await run(() => studio.addBoardNote(active, userId, noteText, boardItems), 'Could not add the note');
    if (row) { items.upsertLocal(row); setNoteText(''); setNoting(false); setSelectedId(row.id); }
  };

  const save = async (item: MoodBoardItem, patch: Patch, undoLabel?: string) => {
    const origin = undoOrigin();
    const before: Patch = { x: item.x, y: item.y, w: item.w, z: item.z, note: item.note };
    items.upsertLocal({ ...item, ...patch });
    const row = await run(() => studio.updateBoardItem(item.id, patch), 'Could not save that change');
    if (!row) { items.upsertLocal(item); return; }
    items.upsertLocal(row);
    if (undoLabel) {
      pushUndo(undoLabel, async () => {
        const back: Patch = {};
        for (const k of Object.keys(patch) as Array<keyof Patch>) (back as Record<string, unknown>)[k] = before[k];
        items.upsertLocal(await studio.updateBoardItem(item.id, back));
      }, origin, undefined, async () => {
        items.upsertLocal(await studio.updateBoardItem(item.id, patch));
      });
    }
  };

  const makeLink = async () => {
    if (!active) return;
    const row = await run(() => studio.shareBoard(active, userId, expiryDays), 'Could not make the board link');
    if (row) setShare({ boardId: active.id, row });
  };
  // Change when the existing link stops working: a number of days from now, or never.
  const changeExpiry = async (value: string) => {
    if (!active || !value) return;
    const days = value === 'never' ? null : Number(value);
    const row = await run(() => studio.setBoardShareExpiry(active.id, days), 'Could not change when the link expires');
    if (row) { setShare({ boardId: active.id, row }); toast(days == null ? 'The link no longer expires' : 'The link expiry is set', 'success'); }
  };
  const changeAccess = async (value: string) => {
    if (!active || !isBoardAccess(value) || value === active.access) return;
    const row = await run(() => studio.setBoardAccess(active.id, value), 'Could not change who can edit the board');
    if (row) { boards.upsertLocal(row); toast(BOARD_ACCESS_INFO[value].blurb, 'success'); }
  };
  const savePin = async () => {
    if (!draftPin) return;
    const item = items.rows.find((i) => i.id === draftPin.itemId);
    if (!item) return;
    const row = await run(() => studio.addBoardPin(item, userId, { x: draftPin.x, y: draftPin.y }, draftPin.text, !!draftPin.crewOnly), 'Could not pin that');
    if (row) { pins.upsertLocal(row); setDraftPin(null); setPinMode(false); }
  };
  const savePinEdit = async () => {
    if (!pinEdit) return;
    const { id, text } = pinEdit;
    const row = await run(() => studio.updateBoardPin(id, { text }), 'Could not save the pin');
    if (row) { pins.upsertLocal(row); setPinEdit(null); }
  };
  const movePin = async (pin: MoodBoardPin, x: number, y: number) => {
    if (x === pin.x && y === pin.y) return;
    pins.upsertLocal({ ...pin, x, y });
    const row = await run(() => studio.updateBoardPin(pin.id, { x, y }), 'Could not move the pin');
    pins.upsertLocal(row ?? pin);
  };
  const startPinDrag = (e: React.PointerEvent<HTMLButtonElement>, pin: MoodBoardPin) => {
    e.stopPropagation();
    if (!canEdit || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setPinDrag({ id: pin.id, x: pin.x, y: pin.y, startX: e.clientX, startY: e.clientY, moved: false });
  };
  const dragPin = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pinDrag) return;
    const card = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!card) return;
    const moved = pinDrag.moved || Math.hypot(e.clientX - pinDrag.startX, e.clientY - pinDrag.startY) > 4;
    setPinDrag({ ...pinDrag, ...(moved ? pinPoint(e.clientX, e.clientY, card) : {}), moved });
  };
  const dropPin = (pin: MoodBoardPin) => {
    const d = pinDrag;
    setPinDrag(null);
    if (d?.id === pin.id && d.moved) void movePin(pin, d.x, d.y);
  };
  // Arrow keys nudge a focused pin (Shift: further), as they move a card.
  const nudgePin = (e: React.KeyboardEvent, pin: MoodBoardPin) => {
    const step = e.shiftKey ? 5 : 1;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    e.stopPropagation();
    if (!d || !canEdit) return;
    e.preventDefault();
    const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    void movePin(pin, clamp(pin.x + d[0]), clamp(pin.y + d[1]));
  };

  const removePin = async (id: string) => {
    if (await run(() => undoableDelete({ label: 'Removed a pin', sources: [{ table: 'mood_board_pins', column: 'id', value: id }], remove: () => studio.removeBoardPin(id), after: () => pins.reload(), redoAfter: () => pins.removeLocal(id) }).then(() => true), 'Could not remove the pin')) pins.removeLocal(id);
  };
  const stopSharing = async () => {
    if (!active) return;
    if (!(await confirm('Stop sharing this board? The link stops working at once.'))) return;
    if (await run(() => studio.closeBoardShare(active.id).then(() => true), 'Could not close the board link')) setShare({ boardId: active.id, row: null });
  };
  const replaceLink = async () => {
    if (!active) return;
    // A new address keeps the old link's expiry (rotating a link that was set to end must not make a link that never ends).
    const keepExpiry = currentShare?.expires_at ?? null;
    if (!(await confirm(`Make a new link? The old one stops working at once, and anyone you sent it to will need the new one. ${keepExpiry ? 'The new link ends when the old one would have.' : 'The new link does not expire.'}`))) return;
    const row = await run(() => studio.newBoardLink(active, userId, keepExpiry), 'Could not make a new link');
    if (row) setShare({ boardId: active.id, row });
  };
  const copyLink = async (token: string) => {
    try { await navigator.clipboard.writeText(boardShareUrl(window.location.origin, token)); toast('Link copied', 'success'); }
    catch { toast('Could not copy: select the link and copy it', 'error'); }
  };

  const removeItem = async (item: MoodBoardItem) => {
    if (!(await confirm(`Take this off the board? ${item.media_id ? 'The library item stays.' : item.note ? 'The note goes with it.' : 'The thing itself stays in the project, with its links.'} Ctrl/⌘ Z puts it back with its pins.`))) return;
    const sources = [{ table: 'mood_board_items', column: 'id', value: item.id }, { table: 'mood_board_pins', column: 'item_id', value: item.id }];
    if (await run(() => undoableDelete({ label: 'Took an item off the board', sources, remove: () => studio.removeBoardItem(item.id), after: () => Promise.all([items.reload(), pins.reload()]), redoAfter: () => { items.removeLocal(item.id); setSelectedId((cur) => (cur === item.id ? null : cur)); return pins.reload(); } }).then(() => true), 'Could not take that off the board')) { items.removeLocal(item.id); setSelectedId(null); }
  };

  const toFront = (item: MoodBoardItem) => save(item, { z: boardItems.reduce((m, i) => Math.max(m, i.z), 0) + 1 });

  // --- The canvas: things, people, lines, frames, branches. ---
  const placeThing = async (entityId: string) => {
    if (!active) return;
    const rows = await run(() => addBoardThings(active, userId, [entityId], boardItems), 'Could not put that on the board');
    if (rows?.length) { rows.forEach((r) => items.upsertLocal(r)); setSelectedId(rows[0].id); }
  };
  const placePerson = async (personId: string) => {
    if (!active) return;
    const rows = await run(() => addBoardPeople(active, userId, [personId], boardItems), 'Could not put them on the board');
    if (rows?.length) { rows.forEach((r) => items.upsertLocal(r)); setSelectedId(rows[0].id); }
  };
  // Link mode: the first card clicked, then the second, makes a link between the two things (a line); it stays on for the next.
  const linkTo = async (item: MoodBoardItem) => {
    let card = item;
    if (!nodeOf(card) && card.note) {
      // A note becomes an Idea so it can take a line (it keeps its text; the idea is in Things).
      const made = await run(() => noteToIdea(project.id, card), 'Could not turn that note into a thing');
      if (!made) return;
      items.upsertLocal(made);
      card = made;
      toast('The note is now an idea in Things, so it can be linked.', 'success');
    }
    const node = nodeOf(card);
    if (!node) { toast('People are not linked on the board yet: link the things they work on.', 'info'); return; }
    const from = linkFrom ? boardItems.find((c) => c.id === linkFrom) : undefined;
    const fromNode = from ? nodeOf(from) : null;
    if (!from || !fromNode) { setLinkFrom(card.id); return; }
    if (from.id === card.id || fromNode === node) { setLinkFrom(null); return; }
    setLinkFrom(null);
    const origin = undoOrigin();
    const res = await attach(project.id, fromNode, node);
    if ('error' in res) { toast(`Could not link them: ${res.error}`, 'error'); return; }
    await links.reload();
    pushUndo('Linked two things', async () => { const err = await detach(res.id); if (err) throw new Error(err); await links.reload(); }, origin);
  };
  const unlink = async (linkId: string) => {
    try {
      await undoableDelete({ label: 'Removed a link', sources: [{ table: 'links', column: 'id', value: linkId }], remove: async () => { const err = await detach(linkId); if (err) throw new Error(err); }, after: () => links.reload(), redoAfter: () => links.reload() });
    } catch (e) { toast(errMessage(e, 'Could not remove the link'), 'error'); return; }
    void links.reload();
  };
  const addFrame = async () => {
    if (!active) return;
    const around = selected ? [selected] : [];
    const label = `Group ${boardGroups.length + 1}`;
    const made = await run(() => addBoardGroup(active, userId, label, frameAround(around), around.map((c) => c.id)), 'Could not make the frame');
    if (made) { groups.upsertLocal(made.group); made.cards.forEach((c) => items.upsertLocal(c)); setGroupId(made.group.id); toast('Frame made: drag its name to move it with its cards, double-click to rename it.', 'success'); }
  };
  const movingFrames = useMemo(() => {
    const g = frameDrag && boardGroups.find((x) => x.id === frameDrag.id);
    return new Set(g ? [g.id, ...nestedFrames(g, boardGroups).map((f) => f.id)] : []);
  }, [frameDrag, boardGroups]);
  const moveFrame = async (g: GroupRow, dx: number, dy: number) => {
    const plan = moveFrameTree(g, boardGroups, boardItems, dx, dy);
    const all = [{ id: g.id, ...plan.group }, ...plan.nested];
    all.forEach((f) => { const row = boardGroups.find((x) => x.id === f.id); if (row) groups.upsertLocal({ ...row, x: f.x, y: f.y }); });
    plan.cards.forEach((c) => { const it = boardItems.find((m) => m.id === c.id); if (it) items.upsertLocal({ ...it, ...c }); });
    const saved = await run(async () => { const grs = await Promise.all(all.map((f) => updateBoardGroup(f.id, { x: f.x, y: f.y }))); const cs = await moveCards(plan.cards); return { grs, cs }; }, 'Could not move the frame');
    if (!saved) return;
    saved.grs.forEach((gr) => groups.upsertLocal(gr));
    saved.cs.forEach((c) => items.upsertLocal(c));
  };
  const resizeFrame = async (g: GroupRow, w: number, h: number) => {
    const row = await run(() => updateBoardGroup(g.id, { w, h }), 'Could not resize the frame');
    if (row) groups.upsertLocal(row);
  };
  const renameFrame = async (g: GroupRow, label: string) => {
    const row = await run(() => updateBoardGroup(g.id, { label }), 'Could not rename the frame');
    if (row) groups.upsertLocal(row);
  };
  const deleteFrame = async (g: GroupRow) => {
    if (await run(() => undoableDelete({ label: 'Removed a frame', sources: [{ table: 'mood_board_groups', column: 'id', value: g.id }, { table: 'mood_board_items', column: 'group_id', value: g.id, relink: true }], remove: () => removeBoardGroup(g.id), after: () => Promise.all([groups.reload(), items.reload()]), redoAfter: () => Promise.all([groups.reload(), items.reload()]) }).then(() => true), 'Could not remove the frame')) {
      groups.removeLocal(g.id);
      void items.reload();
      setGroupId(null);
    }
  };
  // After a card is let go: the frame under its centre is its frame (or none).
  const refileCard = async (item: MoodBoardItem, at: { x: number; y: number }) => {
    const g = groupAt(cardCentre({ ...at, w: item.w }), boardGroups);
    if ((g?.id ?? null) === (item.group_id ?? null)) return;
    const row = await run(() => setCardGroup(item.id, g?.id ?? null), 'Could not change the frame');
    if (row) items.upsertLocal(row);
  };
  const branchFrom = async (item: MoodBoardItem) => {
    const node = nodeOf(item);
    if (!active || !node) return;
    const origin = entityById.get(node);
    const label = origin?.label ?? (item.media_id ? mediaById.get(item.media_id)?.title : '') ?? 'Untitled';
    const made = await run(() => branchBoard(project.id, userId, { origin: { id: node, label: label || 'Untitled' }, parent: active, seed: branchSeed(node, links.rows, entities.rows) }), 'Could not start the branch');
    if (!made) return;
    boards.upsertLocal(made.board);
    made.cards.forEach((c) => items.upsertLocal(c));
    setActiveId(made.board.id);
    setSelectedId(null);
    toast('A branch: the thing and what it links to. Play here; fold it back in when it is ready.', 'success');
  };
  const foldIn = async () => {
    if (!active || !parent) return;
    const parentCards = items.rows.filter((i) => i.board_id === parent.id);
    const plan = foldPlan(boardItems, parentCards);
    if (!(await confirm(`Fold “${active.name}” back into “${parent.name}”? ${plan.length ? `${plan.length} card${plan.length === 1 ? '' : 's'} it does not have yet go onto it; its links show there already.` : 'It has everything on this branch already.'} The branch stays, marked folded.`))) return;
    const done = await run(() => foldBranch(active, parent, userId, plan), 'Could not fold the branch in');
    if (!done) return;
    boards.upsertLocal(done.board);
    done.cards.forEach((c) => items.upsertLocal(c));
    setActiveId(parent.id);
    toast(`Folded into “${parent.name}”.`, 'success');
  };
  const reopen = async () => {
    if (!active) return;
    const row = await run(() => reopenBranch(active.id), 'Could not reopen the branch');
    if (row) boards.upsertLocal(row);
  };

  // Dragging: pointer events, in percent of the canvas; one save when the card is let go.
  const startDrag = (e: React.PointerEvent, item: MoodBoardItem) => {
    if (e.button !== 0 || editing) return;
    setSelectedId(item.id);
    setGroupId(null);
    if (linkMode) { e.preventDefault(); void linkTo(item); return; }
    if (pinMode) {
      // Pin mode: the click fixes a note to that spot on the card instead of dragging it.
      if (!canEdit) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      setDraftPin({ itemId: item.id, ...pinPoint(e.clientX, e.clientY, r), text: '' });
      return;
    }
    if (!canEdit) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const startX = e.clientX, startY = e.clientY;
    let moved = false;
    let last = { x: item.x, y: item.y };
    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) < 4) return;
      moved = true;
      const dx = ((ev.clientX - startX) / rect.width) * 100, dy = ((ev.clientY - startY) / rect.height) * 100;
      last = clampPoint(item.x + dx, item.y + dy, item.w);
      setDrag({ id: item.id, ...last });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDrag(null);
      if (moved) {
        const at = { x: Math.round(last.x * 10) / 10, y: Math.round(last.y * 10) / 10 };
        void save(item, at, 'Moved a card').then(() => refileCard(item, at));
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const onKey = (e: React.KeyboardEvent, item: MoodBoardItem) => {
    // Keys pressed on something inside the card (a pin button) belong to it, not to the card: Backspace on a pin must not delete the card.
    if (e.target !== e.currentTarget) return;
    if (editing || !canEdit) return;
    const step = e.shiftKey ? 5 : 1;
    const d = e.key === 'ArrowLeft' ? [-step, 0] : e.key === 'ArrowRight' ? [step, 0] : e.key === 'ArrowUp' ? [0, -step] : e.key === 'ArrowDown' ? [0, step] : null;
    if (d) { e.preventDefault(); void save(item, clampPoint(item.x + d[0], item.y + d[1], item.w), 'Moved a card'); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); void removeItem(item); }
    else if (e.key === 'Enter' && item.note) { e.preventDefault(); setEditing({ id: item.id, text: item.note }); }
  };

  const print = () => {
    if (!active) return;
    if (pins.status === 'error') toast('The pins could not be loaded, so this print has none.', 'info');
    if (!printHtmlString(boardPrintHtml(active, boardItems, { titleOf: (i) => thingText(i) ?? ((i.media_id ? mediaById.get(i.media_id)?.title : '') || 'Untitled'), srcOf, palette: colours, pinsOf: (i) => pinsByItem.get(i.id) ?? [] }))) toast('Could not open the print dialog.', 'error');
  };

  const openBoard = (board: MoodBoard) => { setActiveId(board.id); setSelectedId(null); setGroupId(null); setLinkFrom(null); changeQuery(''); };
  const selected = boardItems.find((i) => i.id === selectedId) ?? null;

  if (boards.status === 'error') return <ErrorBar message={boards.error ?? 'Could not load the mood boards'} onRetry={() => void boards.reload()} />;

  return (
    <section aria-label="Mood boards" onKeyDown={(e) => {
      // "/" jumps to the board's search from anywhere in the boards (not while typing, not with a modifier).
      const t = e.target as HTMLElement;
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable && searchRef.current) { e.preventDefault(); searchRef.current.focus(); }
    }}>
      <div className={b.bar}>
        <Input size="sm" className={b.grow} aria-label="New board name" placeholder="New board, e.g. Maya: look" value={newName} maxLength={120}
          onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void createBoard(); }} />
        <Select size="sm" aria-label="Board type" value={newTemplate} onChange={(e) => setNewTemplate(e.target.value as BoardTemplate)}>
          {BOARD_TEMPLATES.map((t) => <option key={t} value={t}>{TEMPLATE_INFO[t].label}</option>)}
        </Select>
        <Button variant="primary" size="sm" onClick={() => void createBoard()} disabled={!newName.trim()}>Create board</Button>
      </div>
      {newTemplate !== 'free' && <p className={b.hint}>{TEMPLATE_INFO[newTemplate].blurb} It starts with {TEMPLATE_INFO[newTemplate].notes.length} note cards to fill in.</p>}

      {boards.status === 'loading' ? null : !boards.rows.length ? (
        <><EmptyState icon={<LayoutGrid size={28} />} title="No boards yet" subtitle="Make a board for a character, a place, a tone or a palette, then pull references from the library onto it." /><StageHint surface="boards" /></>
      ) : (
        <>
          <div className={b.tabs} role="tablist" aria-label="Boards">
            {topBoards.map((r) => (
              <PillZone key={r.id} descriptor={{ module: 'studio', title: r.name, fields: [{ label: 'Board', value: active?.id === r.id ? 'Open' : (BOARD_ACCESS_INFO[r.access as keyof typeof BOARD_ACCESS_INFO]?.label ?? r.access) }], actions: [
                { id: `open-board-${r.id}`, slot: 'open', label: '→ Open board', onClick: () => openBoard(r) },
                ...(active?.id === r.id && canEdit ? [{ id: `rename-board-${r.id}`, slot: 'edit' as const, label: 'Rename board', onClick: () => setRenaming(r.id) }] : []),
                ...(active?.id === r.id && canShape ? [{ id: `share-board-${r.id}`, slot: 'share' as const, label: shareOpen ? 'Hide share link' : 'Share link', onClick: () => setShareOpen((v) => !v) }] : []),
                ...(active?.id === r.id && canEdit ? [{ id: `delete-board-${r.id}`, slot: 'more' as const, label: 'Delete board', onClick: () => void removeBoard(r) }] : []),
              ] }}>
              <PlainButton type="button" role="tab" aria-selected={trail[0]?.id === r.id} className={b.tab} onClick={() => openBoard(r)}>{r.name}</PlainButton>
              </PillZone>
            ))}
          </div>
          {active && (trail.length > 1 || active.origin_entity_id || branches.length > 0) && (
            <nav className={b.trail} aria-label="Branches">
              {trail.length > 1 && (
                <>
                  <GitBranch className={b.lineIcon} aria-hidden />
                  {trail.slice(0, -1).map((t) => <React.Fragment key={t.id}><Button variant="ghost" size="sm" onClick={() => openBoard(t)}>{t.name}</Button><span aria-hidden>›</span></React.Fragment>)}
                  <span aria-current="page">{active.name}</span>
                </>
              )}
              {active.origin_entity_id && entityById.has(active.origin_entity_id) && (
                <span>· branched from <Button variant="ghost" size="sm" onClick={() => openCard(active.origin_entity_id as string)}>{entityById.get(active.origin_entity_id)?.label}</Button></span>
              )}
              {parent && <Button variant="quiet" size="sm" leftIcon={<CornerUpLeft aria-hidden />} onClick={() => openBoard(parent)}>Back to {parent.name}</Button>}
              {parent && !active.folded_at && canEditBoard(parent.access, canShape, boardEditors.grantedBoards.has(parent.id)) && <Button variant="primary" size="sm" leftIcon={<Merge aria-hidden />} onClick={() => void foldIn()}>Fold back in</Button>}
              {active.folded_at && <span role="status">· folded in on {new Date(active.folded_at).toLocaleDateString()} {canEdit && <Button variant="ghost" size="sm" onClick={() => void reopen()}>Reopen</Button>}</span>}
              {branches.length > 0 && (
                <span>· branches: {branches.map((br, n) => <React.Fragment key={br.id}>{n > 0 && ', '}<Button variant="ghost" size="sm" onClick={() => openBoard(br)}>{br.name}{br.folded_at ? ' (folded)' : ''}</Button></React.Fragment>)}</span>
              )}
            </nav>
          )}
          {active && (
            <>
              <div className={b.bar}>
                {!canEdit ? null : renaming === active.id
                  ? <Input size="sm" className={b.grow} aria-label="Board name" autoFocus defaultValue={active.name} maxLength={120} onBlur={(e) => void rename(active, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} />
                  : <Button variant="quiet" size="sm" onClick={() => setRenaming(active.id)}>Rename</Button>}
                {canEdit && <Button variant="quiet" size="sm" onClick={() => setPicking(true)}><ImagePlus size={12} /> Add from library</Button>}
                {canEdit && <Button variant="quiet" size="sm" aria-expanded={noting} onClick={() => setNoting((v) => !v)}><StickyNote size={12} /> Add note</Button>}
                {canEdit && <Button variant="quiet" size="sm" leftIcon={<Boxes aria-hidden />} aria-expanded={placing === 'things'} onClick={() => { setPlacing((v) => (v === 'things' ? null : 'things')); setPlaceQuery(''); }}>Add from project</Button>}
                {canEdit && <Button variant="quiet" size="sm" leftIcon={<Users aria-hidden />} aria-expanded={placing === 'people'} onClick={() => setPlacing((v) => (v === 'people' ? null : 'people'))}>Add a person</Button>}
                {canEdit && boardItems.length > 1 && <Button variant="quiet" size="sm" leftIcon={<Spline aria-hidden />} aria-pressed={linkMode} onClick={() => { setLinkMode((v) => !v); setLinkFrom(null); setPinMode(false); }}>{linkMode ? (linkFrom ? 'Now click the second card' : 'Click two cards to link them') : 'Link two cards'}</Button>}
                {canEdit && <Button variant="quiet" size="sm" leftIcon={<Frame aria-hidden />} onClick={() => void addFrame()}>{selected ? 'Frame this card' : 'Add a frame'}</Button>}
                {canEdit && boardItems.length > 0 && <Button variant="quiet" size="sm" aria-pressed={pinMode} onClick={() => { setPinMode((v) => !v); setDraftPin(null); setLinkMode(false); setLinkFrom(null); }}><MapPin size={12} /> {pinMode ? 'Click a card to pin' : 'Pin a note'}</Button>}
                {canEdit && pinMode && <span className={s.hint}>Pins are shown on the board’s shared link, if it has one, unless marked crew only.</span>}
                {canShape && (
                  <Select size="sm" aria-label="Who can edit this board" value={active.access} onChange={(e) => void changeAccess(e.target.value)}>
                    {BOARD_ACCESS.map((a) => <option key={a} value={a}>{BOARD_ACCESS_INFO[a].label}</option>)}
                  </Select>
                )}
                {canShape && active.access !== 'open' && (
                  <BoardEditors projectId={project.id} boardId={active.id} ownerId={creatorId} team={team} rows={boardEditors.rows} onChanged={boardEditors.reload} />
                )}
                <Button variant="quiet" size="sm" onClick={() => setPresenting(true)} disabled={!slides.length}><Presentation size={12} /> Slideshow</Button>
                <Button variant="quiet" size="sm" onClick={() => setPrintOpen(true)} disabled={!boardItems.length} aria-label="Print suite: the mood board"><Printer size={12} aria-hidden /> Print suite</Button>
                <Button variant="quiet" size="sm" onClick={() => void saveBoardVersion(active)} isLoading={savingVersion}>Save a version</Button>
                {printOpen && <PrintSuiteDialog label="the mood board" onPrint={print} onClose={() => setPrintOpen(false)} />}
                {canShape && <Button variant="quiet" size="sm" aria-expanded={shareOpen} onClick={() => setShareOpen((v) => !v)}><Link2 size={12} /> Share link</Button>}
                {canEdit && <Button variant="danger" size="sm" onClick={() => void removeBoard(active)}><Trash2 size={12} /> Delete board</Button>}
              </div>
              {!canEdit && <p className={b.hint} role="status">{BOARD_ACCESS_INFO[active.access as keyof typeof BOARD_ACCESS_INFO]?.blurb ?? 'View only.'} You can look, search and present it.</p>}
              {draftPin && (
                <div className={b.bar} role="group" aria-label="New pin">
                  <Input size="sm" className={b.grow} aria-label="Pin text" autoFocus maxLength={500} placeholder="What should they notice here?" value={draftPin.text}
                    onChange={(e) => setDraftPin({ ...draftPin, text: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void savePin(); } else if (e.key === 'Escape') { e.stopPropagation(); setDraftPin(null); } }} />
                  <DiscSwitch compact label="Crew only" on={!!draftPin.crewOnly} onChange={() => setDraftPin({ ...draftPin, crewOnly: !draftPin.crewOnly })} />
                  <Button variant="primary" size="sm" onClick={() => void savePin()} disabled={!draftPin.text.trim()}>Pin</Button>
                  <Button variant="quiet" size="sm" onClick={() => setDraftPin(null)}>Cancel</Button>
                </div>
              )}
              {canShape && shareOpen && (
                <div className={b.share} role="group" aria-label="Share this board">
                  <p className={b.hint}>Anyone with the link can see this board: its cards, notes, pins and the images on it. Not the rest of the library. You can stop it at any time, or let it expire.</p>
                  {currentShare === undefined ? <p className={b.hint}>Looking…</p> : currentShare ? (
                    <>
                      <div className={b.bar}>
                        <Input size="sm" className={b.grow} aria-label="Board link" readOnly value={boardShareUrl(typeof window === 'undefined' ? '' : window.location.origin, currentShare.token)} onFocus={(e) => e.currentTarget.select()} />
                        <Button variant="primary" size="sm" onClick={() => void copyLink(currentShare.token)}>Copy link</Button>
                        <Button variant="quiet" size="sm" onClick={() => void replaceLink()}>New link</Button>
                        <Button variant="danger" size="sm" onClick={() => void stopSharing()}>Stop sharing</Button>
                      </div>
                      <div className={b.bar}>
                        <p className={b.hint} role="status">
                          {shareExpiryState(currentShare.expires_at, new Date()) === 'never' && 'This link does not expire.'}
                          {shareExpiryState(currentShare.expires_at, new Date()) === 'live' && `This link stops working on ${new Date(currentShare.expires_at as string).toLocaleString()}.`}
                          {shareExpiryState(currentShare.expires_at, new Date()) === 'expired' && 'This link has expired: anyone who opens it sees nothing. Set a new expiry, or make a new link.'}
                        </p>
                        <Select size="sm" aria-label="Change when the link expires" value="" onChange={(e) => void changeExpiry(e.target.value)}>
                          <option value="">Change expiry…</option>
                          <option value="never">Never expires</option>
                          {SHARE_EXPIRY_CHOICES.filter((c) => c.days != null).map((c) => <option key={c.days} value={String(c.days)}>{c.label.replace('Expires', 'Expire')} from now</option>)}
                        </Select>
                      </div>
                    </>
                  ) : (
                    <div className={b.bar}>
                      <Select size="sm" aria-label="When the new link expires" value={expiryDays == null ? '' : String(expiryDays)} onChange={(e) => setExpiryDays(e.target.value ? Number(e.target.value) : null)}>
                        {SHARE_EXPIRY_CHOICES.map((c) => <option key={String(c.days)} value={c.days == null ? '' : String(c.days)}>{c.label}</option>)}
                      </Select>
                      <Button variant="primary" size="sm" onClick={() => void makeLink()}>Make a link</Button>
                    </div>
                  )}
                </div>
              )}
              {noting && (
                <div className={b.bar}>
                  <Textarea className={b.grow} aria-label="Note text" rows={2} maxLength={1000} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="A line, a colour, a feeling..." />
                  <Button variant="primary" size="sm" onClick={() => void addNote()} disabled={!noteText.trim()}>Add</Button>
                </div>
              )}

              {placing === 'things' && (
                <div className={b.picker} role="group" aria-label="Add from the project">
                  <Input aria-label="Find a thing in the project" autoFocus placeholder="A scene, a character, a place, a track…" value={placeQuery} maxLength={80} onChange={(e) => setPlaceQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setPlacing(null); }} />
                  {entities.status === 'loading' ? <p className={b.hint}>Looking…</p> : candidates.length === 0 ? (
                    <p className={b.hint}>{placeQuery.trim() ? 'Nothing in the project matches.' : 'Everything the project keeps is on this board already, or the project has nothing yet. Library items come from Add from library.'}</p>
                  ) : (
                    <ul className={b.pickList}>
                      {candidates.map((c) => (
                        <li key={c.id}><Button variant="ghost" size="sm" fullWidth className={b.pickItem} onClick={() => void placeThing(c.id)}><span className={b.pickKind}>{kindName(c.kind)}</span>{c.label}</Button></li>
                      ))}
                    </ul>
                  )}
                  <div><Button variant="quiet" size="sm" onClick={() => setPlacing(null)}>Done</Button></div>
                </div>
              )}
              {placing === 'people' && (
                <div className={b.picker} role="group" aria-label="Add a person">
                  {(() => {
                    const placed = new Set(boardItems.map((c) => c.person_id).filter(Boolean));
                    const left = team.filter((t) => !placed.has(t.id));
                    return left.length === 0
                      ? <p className={b.hint}>{team.length ? 'Everyone on the project is on this board.' : 'The people on the project show here once they join it.'}</p>
                      : <ul className={b.pickList}>{left.map((t) => <li key={t.id}><Button variant="ghost" size="sm" fullWidth className={b.pickItem} onClick={() => void placePerson(t.id)}><span className={b.pickKind}>{t.role}</span>{t.name}</Button></li>)}</ul>;
                  })()}
                  <div><Button variant="quiet" size="sm" onClick={() => setPlacing(null)}>Done</Button></div>
                </div>
              )}

              {boardItems.length > 0 && (
                <div className={b.search} role="search" aria-label="Search this board">
                  <Search size={14} aria-hidden />
                  <input ref={searchRef} type="search" className={b.searchInput} aria-label="Search this board" placeholder="Search this board ( / )" value={query} maxLength={80}
                    onChange={(e) => changeQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); goMatch(e.shiftKey ? -1 : 1); }
                      else if (e.key === 'Escape') { e.stopPropagation(); if (query) changeQuery(''); else e.currentTarget.blur(); }
                    }} />
                  <span className={b.count} role="status" aria-live="polite">{matchLabel(query, matchIds.length, current)}</span>
                  <IconButton size="sm" round onClick={() => goMatch(-1)} disabled={!matchIds.length} label="Previous match"><ChevronUp size={14} aria-hidden /></IconButton>
                  <IconButton size="sm" round onClick={() => goMatch(1)} disabled={!matchIds.length} label="Next match"><ChevronDown size={14} aria-hidden /></IconButton>
                  <IconButton size="sm" round onClick={() => { changeQuery(''); searchRef.current?.focus(); }} disabled={!query} label="Clear search"><X size={14} aria-hidden /></IconButton>
                </div>
              )}
              <div className={b.zoomBar} role="group" aria-label="Zoom the board">
                <IconButton size="sm" round onClick={() => setZoom(zoomOut(zoom))} disabled={zoom <= ZOOM_MIN} label="Zoom out"><ZoomOut aria-hidden /></IconButton>
                <span className={b.count} role="status" aria-live="polite">{zoomLabel(zoom)}</span>
                <IconButton size="sm" round onClick={() => setZoom(zoomIn(zoom))} disabled={zoom >= ZOOM_MAX} label="Zoom in"><ZoomIn aria-hidden /></IconButton>
                {zoom > ZOOM_MIN && <Button variant="quiet" size="sm" onClick={() => setZoom(ZOOM_MIN)}>Fit the board</Button>}
              </div>
              <div ref={viewRef} className={b.viewport} data-zoomed={zoom > ZOOM_MIN ? '' : undefined}>
              <div ref={canvasRef} className={b.canvas} style={{ width: `${zoom * 100}%` }} role="listbox" aria-label={`Board: ${active.name}`} onPointerDown={(e) => { if (e.target === e.currentTarget) { setSelectedId(null); setGroupId(null); setLinkFrom(null); panFrom(e); } }}>
                <BoardFrames canvas={canvasRef} groups={boardGroups} moving={frameDrag} canEdit={canEdit} selectedId={groupId} onSelect={(id) => { setGroupId(id); if (id) setSelectedId(null); }}
                  onPreview={setFrameDrag} onMove={(g, dx, dy) => void moveFrame(g, dx, dy)} onResize={(g, w, h) => void resizeFrame(g, w, h)} onRename={(g, l) => void renameFrame(g, l)} />
                <BoardLines canvas={canvasRef} lines={found.active ? [] : lines} focusId={selectedId}
                  layoutKey={`${boardItems.map((i) => `${i.id}:${i.x}:${i.y}:${i.w}`).join('|')}|${drag ? `${drag.id}:${drag.x}:${drag.y}` : ''}|${frameDrag ? `${frameDrag.id}:${frameDrag.dx}:${frameDrag.dy}` : ''}`} />
                {found.active && !matchIds.length && <div className={b.empty} role="status">Nothing on this board matches “{query.trim()}”.</div>}
                {!boardItems.length && !boardGroups.length && <div className={b.empty}>An empty board. Bring anything from the project onto it (a scene, a character, a track, a person, a picture from the library) or write a note, then drag them where they belong and link what goes together.</div>}
                {boardItems.map((i) => {
                  const m = i.media_id ? mediaById.get(i.media_id) : undefined;
                  const pos = drag?.id === i.id ? drag : frameDrag && i.group_id && movingFrames.has(i.group_id) ? clampPoint(i.x + frameDrag.dx, i.y + frameDrag.dy, i.w) : i;
                  const ent = i.entity_id ? entityById.get(i.entity_id) : undefined;
                  const person = i.person_id ? teamById.get(i.person_id) : undefined;
                  const hit = matchById.get(i.id);
                  const why = hit?.fields.find((f) => f.field === 'notes' || f.field === 'tag' || f.field === 'source');
                  const label = i.note ? `Note: ${i.note.slice(0, 40)}` : thingText(i) ?? `${m?.title || 'Untitled'}`;
                  return (
                    <PillZone key={i.id} descriptor={{ module: 'studio', title: label, fields: [{ label: 'Card', value: i.note ? 'Note' : ent ? kindName(ent.kind) : i.person_id ? 'Person' : (m?.kind ?? 'Removed item') }, ...((pinsByItem.get(i.id)?.length ?? 0) > 0 ? [{ label: 'Pins', value: `${pinsByItem.get(i.id)!.length}` }] : [])], actions: [
                      { id: `select-card-${i.id}`, slot: 'open', label: '→ Select card', onClick: () => setSelectedId(i.id) },
                      ...(canEdit && i.note ? [{ id: `edit-card-${i.id}`, slot: 'edit' as const, label: 'Edit note', onClick: () => setEditing({ id: i.id, text: i.note ?? '' }) }] : []),
                      ...(i.entity_id ? [{ id: `open-thing-${i.id}`, slot: 'view' as const, label: 'Open card', onClick: () => openCard(i.entity_id as string) }] : []),
                      ...(canEdit && nodeOf(i) ? [{ id: `branch-card-${i.id}`, slot: 'edit' as const, label: 'Branch from here', onClick: () => void branchFrom(i) }] : []),
                      ...(canEdit ? [{ id: `front-card-${i.id}`, slot: 'view' as const, label: 'Bring to front', onClick: () => void toFront(i) }] : []),
                      ...(canEdit ? [{ id: `remove-card-${i.id}`, slot: 'more' as const, label: 'Remove from board', onClick: () => void removeItem(i) }] : []),
                    ] }}>
                    <div data-card-id={i.id} className={`${b.card} ${found.active && !hit ? b.filtered : ''} ${hit && matchIds[current] === i.id ? b.current : ''} ${linkFrom === i.id ? b.linking : ''}`} role="option" aria-selected={selectedId === i.id} tabIndex={0} aria-label={`${label}. Arrow keys move it, Delete removes it.`}
                      style={{ left: `${pos.x}%`, top: `${pos.y}%`, width: `${i.w}%`, zIndex: i.z + 1 }}
                      onPointerDown={(e) => startDrag(e, i)} onKeyDown={(e) => onKey(e, i)} onFocus={() => setSelectedId(i.id)}
                      onDoubleClick={() => { if (i.note) setEditing({ id: i.id, text: i.note }); else if (i.entity_id) openCard(i.entity_id); }}>
                      {i.note ? (
                        editing?.id === i.id
                          ? <Textarea aria-label="Edit note" autoFocus rows={3} maxLength={1000} value={editing.text}
                              onChange={(e) => setEditing({ id: i.id, text: e.target.value })} onPointerDown={(e) => e.stopPropagation()}
                              onBlur={() => { const t = editing.text; setEditing(null); if (t.trim() && t !== i.note) void save(i, { note: t }, 'Edited a note'); }}
                              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setEditing(null); }} />
                          : <div className={b.noteText}><Hl text={i.note} query={query} /></div>
                      ) : i.entity_id ? (
                        ent ? <ThingCard kind={kindName(ent.kind)} label={ent.label} highlight={<Hl text={ent.label} query={query} />} actions={<UnstuckPanel floating projectId={project.id} format={project.project_type} entity={{ id: ent.id, kind: ent.kind, label: ent.label }} entities={entities.rows} links={links.rows} onOpen={openCard} />} /> : <div className={b.noteText}>This was removed from the project.</div>
                      ) : i.person_id ? (
                        <PersonCard name={person?.name ?? 'Someone on the project'} role={person?.role} avatar={person?.avatar} highlight={<Hl text={person?.name ?? 'Someone on the project'} query={query} />} />
                      ) : m ? (
                        <>
                          <div className={b.visual}><MediaThumbVisual media={m} src={srcOf(i)} /></div>
                          <div className={b.caption}><Hl text={m.title || 'Untitled'} query={query} /></div>
                          {why && !highlightSegments(m.title, query).some((p) => p.hit) &&<div className={b.why}><Hl text={why.text} query={query} /></div>}
                        </>
                      ) : <div className={b.noteText}>This library item was removed.</div>}
                      {(pinsByItem.get(i.id) ?? []).map((p) => {
                        const at = pinDrag?.id === p.id && pinDrag.moved ? pinDrag : p;
                        return (
                          <PlainButton key={p.id} type="button" className={b.pin} style={{ left: `${at.x}%`, top: `${at.y}%`, cursor: canEdit ? 'move' : undefined, touchAction: 'none' }} title={p.text}
                            aria-label={`Pin ${p.n}: ${p.text}${canEdit ? '. Drag or use the arrow keys to move it.' : ''}`}
                            onPointerDown={(e) => startPinDrag(e, p)} onPointerMove={dragPin} onPointerUp={() => dropPin(p)} onPointerCancel={() => setPinDrag(null)}
                            onKeyDown={(e) => nudgePin(e, p)}
                            onClick={() => { if (!pinDrag?.moved) setSelectedId(i.id); }}>{p.n}</PlainButton>
                        );
                      })}
                      {draftPin?.itemId === i.id && <span className={`${b.pin} ${b.pinDraft}`} style={{ left: `${draftPin.x}%`, top: `${draftPin.y}%` }} aria-hidden>+</span>}
                    </div>
                    </PillZone>
                  );
                })}
              </div>
              </div>

              {selected && (pinsByItem.get(selected.id)?.length ?? 0) > 0 && (
                <ol className={b.pinList} aria-label="Pins on the selected card">
                  {(pinsByItem.get(selected.id) ?? []).map((p) => (
                    <li key={p.id}>
                      <span className={b.pinNum}>{p.n}</span>
                      {pinEdit?.id === p.id ? (
                        <>
                          <Input size="sm" className={b.grow} aria-label={`Edit pin ${p.n}`} autoFocus maxLength={500} value={pinEdit.text}
                            onChange={(e) => setPinEdit({ id: p.id, text: e.target.value })}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void savePinEdit(); } else if (e.key === 'Escape') setPinEdit(null); }} />
                          <Button variant="primary" size="sm" onClick={() => void savePinEdit()} disabled={!pinEdit.text.trim()}>Save</Button>
                        </>
                      ) : (
                        <>
                          <span className={b.grow}>{p.text}</span>
                          {canEdit && <Button variant="quiet" size="sm" onClick={() => setPinEdit({ id: p.id, text: p.text })}>Edit</Button>}
                          {canEdit && <Button variant="danger" size="sm" aria-label={`Remove pin ${p.n}`} onClick={() => void removePin(p.id)}><Trash2 size={12} /></Button>}
                        </>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {selected && canEdit && (
                <div className={b.tools} role="toolbar" aria-label="Selected card">
                  {(Object.keys(SIZES) as Array<keyof typeof SIZES>).map((k) => (
                    <Button key={k} variant="quiet" size="sm" aria-pressed={selected.w === SIZES[k]} onClick={() => void save(selected, { w: SIZES[k], ...clampPoint(selected.x, selected.y, SIZES[k]) }, 'Resized a card')}>{k[0].toUpperCase() + k.slice(1)}</Button>
                  ))}
                  <Button variant="quiet" size="sm" onClick={() => void toFront(selected)}><ArrowUpToLine size={12} /> Bring to front</Button>
                  {selected.entity_id && <Button variant="quiet" size="sm" onClick={() => openCard(selected.entity_id as string)}>Open card</Button>}
                  {nodeOf(selected) && <Button variant="quiet" size="sm" leftIcon={<GitBranch aria-hidden />} onClick={() => void branchFrom(selected)}>Branch from here</Button>}
                  {selected.note && <Button variant="quiet" size="sm" onClick={() => setEditing({ id: selected.id, text: selected.note ?? '' })}>Edit note</Button>}
                  <Button variant="danger" size="sm" onClick={() => void removeItem(selected)}><Trash2 size={12} /> Remove</Button>
                </div>
              )}
              {selected && (() => {
                const mine = lines.filter((l) => l.from === selected.id || l.to === selected.id);
                if (!mine.length) return null;
                const nameOf = (cardId: string) => { const c = boardItems.find((x) => x.id === cardId); return c ? (c.note ? c.note.slice(0, 40) : thingText(c) ?? (c.media_id ? mediaById.get(c.media_id)?.title : '') ?? 'Untitled') : ''; };
                return (
                  <ul className={b.pinList} aria-label="Linked on this board">
                    {mine.map((l) => {
                      const other = l.from === selected.id ? l.to : l.from;
                      return (
                        <li key={`${l.linkId}:${other}`}>
                          <Spline className={b.lineIcon} aria-hidden />
                          <span className={b.grow}>{l.kind === 'mentions' ? 'Mentions' : 'Linked to'} {nameOf(other) || 'Untitled'}</span>
                          {canEdit && <Button variant="icon" size="sm" aria-label={`Remove the link to ${nameOf(other) || 'it'}`} onClick={() => void unlink(l.linkId)}><Trash2 aria-hidden /></Button>}
                        </li>
                      );
                    })}
                  </ul>
                );
              })()}
              {groupId && canEdit && (() => {
                const g = boardGroups.find((x) => x.id === groupId);
                if (!g) return null;
                const count = boardItems.filter((c) => c.group_id === g.id).length;
                return (
                  <div className={b.tools} role="toolbar" aria-label="Selected frame">
                    <span className={b.hint}>{g.label}: {count} card{count === 1 ? '' : 's'}. Drop a card inside to add it; drag it out to take it out.</span>
                    <Button variant="danger" size="sm" leftIcon={<Trash2 aria-hidden />} onClick={() => void deleteFrame(g)}>Remove frame</Button>
                  </div>
                );
              })()}
              {colours.length > 0 && (
                <div className={b.swatches} aria-label="Colours on this board"><Palette size={14} aria-hidden /> Colours
                  {colours.map((c) => <span key={c} className={b.sw} style={{ background: c }} title={c} />)}
                </div>
              )}
            </>
          )}
        </>
      )}

      {presenting && active && slides.length > 0 && (
        <BoardSlideshow name={active.name} slides={slides} startIndex={Math.max(0, slides.findIndex((x) => x.id === selectedId))} onClose={() => setPresenting(false)} />
      )}
      {picking && active && (
        <MediaPicker title={`Add to "${active.name}"`} projectId={project.id} userId={userId} media={media}
          excludeIds={new Set(boardItems.map((i) => i.media_id).filter((x): x is string => !!x))} confirmLabel="Add to board"
          onPick={addMedia} onClose={() => setPicking(false)} />
      )}
    </section>
  );
}
