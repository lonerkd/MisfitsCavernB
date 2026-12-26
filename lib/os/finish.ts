// ── The finishing path ───────────────────────────────────────────
// BACKLOG 3.52 (owner, 2026-11-22): the post stages first (picture lock, sound, colour, mastering), then the deliverables, as one
// checklist that takes each kind of project from the locked picture to the files that leave the building, deterministically.
//
// A step is a post item with a known key. What each step NEEDS (the steps it follows, a locked cut, its department's notes resolved,
// the spotting list approved, the cues cleared, the VFX shots approved, the file it produces) is decided by the database
// (`post_step_blockers` in migration 20261127000700), which refuses Done until it holds and reports what still stands in
// `project_progress().finish`; a test keeps the `after` lists and the file rule below identical to the migration's. What lives here is
// which steps each format gets, in what order, what they are called, who usually does them, where each blocker is fixed, and the
// sentences. Pure.

import type { Badge } from '@/lib/writing/core';
import type { Place, ProjectProgress, ProjectSignals } from './progress';

export const STAGE_KEYS = ['picture-lock', 'vfx', 'sound-mix', 'music', 'colour-grade', 'titles', 'master'] as const;
export const DELIVERABLE_KEYS = [
  'picture-master', 'audio-stems', 'subtitles', 'captions', 'cue-sheet', 'trailer', 'key-art', 'stills', 'press-kit', 'screener',
  'social-cut', 'cutdowns', 'thumbnail', 'episode-file', 'transcript', 'show-notes', 'cover-art',
] as const;
export type StageKey = (typeof STAGE_KEYS)[number];
export type DeliverableKey = (typeof DELIVERABLE_KEYS)[number];
export type FinishKey = StageKey | DeliverableKey;
export type FinishKind = 'stage' | 'deliverable';
/** The post departments (post_items.department). */
export type FinishDepartment = 'edit' | 'sound' | 'music' | 'color' | 'vfx' | 'titles' | 'general';

const POST: Place = { kind: 'studio', tab: 'post', section: 'review' };
/** The pipeline itself, where a step's file is attached and it is ticked. */
export const PIPELINE: Place = { kind: 'studio', tab: 'post', section: 'pipeline' };

export interface FinishStepDef {
  key: FinishKey;
  kind: FinishKind;
  label: string;
  hint: string;
  department: FinishDepartment;
  /** Steps this one follows, when they are on the project (the database's list). */
  after: FinishKey[];
  /** It produces a file, which must be attached before it is done (the database's rule). */
  asset: boolean;
  /** What the file is, in the sentence "Attach …". */
  assetLabel?: string;
  /** Crafts from the role model (lib/roles/toolkit.ts) who usually do it; a test keeps every name real. */
  roles: string[];
  /** Where the work is done. */
  place: Place;
  /** Not every film has it: the project owner removes the step when it does not apply. */
  optional?: boolean;
}

const stage = (key: StageKey, label: string, hint: string, department: FinishDepartment, after: FinishKey[], roles: string[], place: Place, more: Partial<FinishStepDef> = {}): FinishStepDef =>
  ({ key, kind: 'stage', label, hint, department, after, asset: false, roles, place, ...more });
const deliverable = (key: DeliverableKey, label: string, hint: string, department: FinishDepartment, after: FinishKey[], roles: string[], assetLabel: string): FinishStepDef =>
  ({ key, kind: 'deliverable', label, hint, department, after, asset: true, assetLabel, roles, place: PIPELINE });

const DELIVERY_ROLES = ['Post supervisor', 'Producer'];

export const FINISH_STEPS: Record<FinishKey, FinishStepDef> = {
  'picture-lock': stage('picture-lock', 'Lock the picture', 'Resolve the edit notes, then the owner locks the cut the film is finished on. Everything after it works to that cut.', 'edit', [],
    ['Editor', 'Director', 'Post supervisor'], POST),
  vfx: stage('vfx', 'Finish the VFX shots', 'Every VFX shot on the list approved. No VFX in this film? The project owner can remove this step.', 'vfx', ['picture-lock'],
    ['VFX artist', 'Post supervisor'], { kind: 'studio', tab: 'post', view: 'vfx' }, { optional: true }),
  'sound-mix': stage('sound-mix', 'Sound edit and mix', 'Approve every item on the spotting list, resolve the sound notes, then attach the mix.', 'sound', ['picture-lock'],
    ['Sound designer', 'Re-recording mixer', 'Post supervisor'], { kind: 'studio', tab: 'post', view: 'spotting' }, { asset: true, assetLabel: 'the mix' }),
  music: stage('music', 'Score and clear the music', 'Every cue on the cue sheet cleared or original, and the music notes resolved.', 'music', ['picture-lock'],
    ['Composer', 'Music supervisor'], { kind: 'studio', tab: 'post', view: 'cues' }),
  'colour-grade': stage('colour-grade', 'Colour grade', 'Grade the locked cut, resolve the colour notes, then attach the graded export.', 'color', ['picture-lock', 'vfx'],
    ['Colorist', 'Director of photography', 'Post supervisor'], { kind: 'studio', tab: 'post', view: 'colour' }, { asset: true, assetLabel: 'the graded export' }),
  titles: stage('titles', 'Titles and credits', 'Titles and the credit roll on the locked cut; resolve the titles notes.', 'titles', ['picture-lock'],
    ['Editor', 'Motion designer', 'Post supervisor'], { kind: 'studio', tab: 'post', view: 'titles' }),
  master: stage('master', 'Master the film', 'The graded picture and the mix married into one master, once every stage before it is done.', 'edit', ['sound-mix', 'music', 'colour-grade', 'titles', 'vfx'],
    ['Post supervisor', 'Editor'], PIPELINE, { asset: true, assetLabel: 'the master' }),

  'picture-master': deliverable('picture-master', 'Picture master (ProRes)', 'The delivery file of the finished film.', 'edit', ['master'], DELIVERY_ROLES, 'the picture master'),
  'audio-stems': deliverable('audio-stems', 'Audio stems (dialogue / music / effects)', 'The mix split into its stems, for foreign versions and trailers.', 'sound', ['sound-mix'], ['Re-recording mixer', 'Sound designer', 'Post supervisor'], 'the stems'),
  subtitles: deliverable('subtitles', 'Subtitles (SRT)', 'A subtitle file timed to the locked cut.', 'titles', ['picture-lock'], ['Assistant editor', 'Post supervisor'], 'the subtitle file'),
  captions: deliverable('captions', 'Captions (SRT)', 'Closed captions timed to the locked cut.', 'titles', ['picture-lock'], ['Assistant editor', 'Post supervisor'], 'the caption file'),
  'cue-sheet': deliverable('cue-sheet', 'Music cue sheet', 'Print it from Music cues & licensing once every cue is cleared.', 'music', ['music'], ['Music supervisor', 'Composer', 'Post supervisor'], 'the cue sheet'),
  trailer: deliverable('trailer', 'Trailer', 'Cut from the locked picture.', 'edit', ['picture-lock'], ['Editor', 'Producer'], 'the trailer'),
  'key-art': deliverable('key-art', 'Poster and key art', 'The image the film is sold with.', 'general', [], ['Producer', 'Director'], 'the poster'),
  stills: deliverable('stills', 'Production stills', 'A selection from the stills log.', 'general', [], ['Stills photographer', 'Producer'], 'the stills'),
  'press-kit': deliverable('press-kit', 'Press kit (EPK)', 'Synopsis, credits, stills and the director’s statement.', 'general', [], ['Producer', 'Director'], 'the press kit'),
  screener: deliverable('screener', 'Festival screener link', 'A private link to the finished film for programmers.', 'edit', ['master'], ['Producer', 'Post supervisor'], 'the screener link'),
  'social-cut': deliverable('social-cut', 'Social cut (vertical)', 'A vertical version for social feeds.', 'edit', ['master'], ['Editor', 'Producer'], 'the social cut'),
  cutdowns: deliverable('cutdowns', 'Cut-downs (30 / 15 / 6 s)', 'The shorter lengths the spot runs in.', 'edit', ['master'], ['Editor', 'Producer'], 'the cut-downs'),
  thumbnail: deliverable('thumbnail', 'Thumbnail', 'The frame people click on.', 'general', [], ['Director', 'Editor', 'Producer'], 'the thumbnail'),
  'episode-file': deliverable('episode-file', 'Episode audio file', 'The mastered episode, ready for the feed.', 'sound', ['master'], ['Producer', 'Re-recording mixer'], 'the episode file'),
  transcript: deliverable('transcript', 'Transcript', 'The words of the episode, for search and accessibility.', 'titles', ['picture-lock'], ['Producer', 'Story producer'], 'the transcript'),
  'show-notes': deliverable('show-notes', 'Show notes', 'What the episode is, who is in it, the links.', 'general', [], ['Producer', 'Writer'], 'the show notes'),
  'cover-art': deliverable('cover-art', 'Cover art', 'The square image the feed shows.', 'general', [], ['Producer', 'Director'], 'the cover art'),
};

/**
 * A step on a format's path: its key, and the name this format gives it (if not the standard one). A pack whose work only borrows
 * a step's mechanics (attach a file, tick it once it is there) also gives its own hint, who does it and what the file is called, so a
 * music project's streaming master never reads like a film's delivery file.
 */
export type PathEntry = FinishKey | readonly [FinishKey, string] | { key: FinishKey; label: string; hint?: string; roles?: string[]; assetLabel?: string };

const FILM: readonly PathEntry[] = [
  'picture-lock', 'vfx', 'sound-mix', 'music', 'colour-grade', 'titles', 'master',
  'picture-master', 'audio-stems', 'subtitles', 'cue-sheet', 'trailer', 'key-art', 'stills', 'press-kit', 'screener',
];
const SPOT: readonly PathEntry[] = [
  'picture-lock', 'vfx', 'sound-mix', 'music', 'colour-grade', 'titles', 'master',
  ['picture-master', 'Spot master'], 'cutdowns', 'captions', 'social-cut', 'cue-sheet',
];

/**
 * Each format's path, in the order the work happens: stages first, then deliverables. Formats are reference data an admin can extend:
 * one this list does not name takes the film's path. An empty path means the format finishes elsewhere (its own deliverables).
 */
export const FINISH_PATHS: Record<string, readonly PathEntry[]> = {
  Feature: FILM,
  'Short Film': FILM,
  Series: FILM,
  'Limited Series': FILM,
  'Web Series': FILM,
  Documentary: FILM,
  Other: FILM,
  'Music Video': ['picture-lock', 'vfx', 'colour-grade', 'titles', ['master', 'Master the video'], ['picture-master', 'Video master'], 'social-cut', 'thumbnail', 'stills'],
  Commercial: SPOT,
  Advertising: SPOT,
  YouTube: ['picture-lock', 'sound-mix', 'colour-grade', 'titles', ['master', 'Export the master'], ['picture-master', 'Upload master'], 'thumbnail', 'captions', 'social-cut'],
  Podcast: [['picture-lock', 'Lock the edit'], ['sound-mix', 'Mix and level'], ['master', 'Master the episode'], 'episode-file', 'transcript', 'show-notes', 'cover-art'],
  'Video Game': [['picture-lock', 'Lock the cinematics cut'], 'vfx', 'sound-mix', 'music', 'colour-grade', 'master', 'trailer', 'key-art', ['stills', 'Screenshots'], 'press-kit'],
  // The creative core's packs (BACKLOG 3.80) take no film stage: a mix or a manuscript is not a locked picture cut. They take the
  // deliverables, each the file that leaves the building, in the pack's own words and checked against its own spec
  // (lib/os/deliverable-specs.ts `FORMAT_SPECS`).
  Music: [
    { key: 'episode-file', label: 'Streaming master', hint: 'The mastered audio as a lossless file (WAV or FLAC), the file a distributor takes. For an EP or album, one file per track or a folder link.', roles: ['Mastering engineer'], assetLabel: 'the streaming master' },
    { key: 'cover-art', label: 'Cover art', hint: 'A square image, at least 3000 pixels on a side: what stores and streaming services show.', roles: ['Graphic designer', 'Illustrator'], assetLabel: 'the cover art' },
    { key: 'audio-stems', label: 'Stems', hint: 'Each mix split into its groups (vocals, drums, bass, music) for remixes, sync and live shows.', roles: ['Mixing engineer'], assetLabel: 'the stems' },
    { key: 'show-notes', label: 'Lyric sheet', hint: 'The lyrics as a document, for the distributor’s lyrics field and the liner notes.', roles: ['Songwriter'], assetLabel: 'the lyric sheet' },
    { key: 'press-kit', label: 'Press kit (EPK)', hint: 'The bio, photos, the story of the release and its links, for press and playlist curators.', roles: ['Record producer', 'Songwriter'], assetLabel: 'the press kit' },
  ],
  Book: [
    { key: 'picture-master', label: 'Print interior (PDF)', hint: 'The typeset pages as one PDF, fonts embedded, at the trim size the printer asks for.', roles: ['Book designer'], assetLabel: 'the print PDF' },
    { key: 'transcript', label: 'E-book (EPUB)', hint: 'The reflowable e-book the stores sell.', roles: ['Book designer'], assetLabel: 'the EPUB' },
    { key: 'key-art', label: 'Front cover', hint: 'The cover image for the stores, at least 1600 × 2560 pixels and taller than wide; the printer’s full wrap is a file of its own.', roles: ['Book designer', 'Illustrator'], assetLabel: 'the cover' },
    { key: 'show-notes', label: 'Description and metadata', hint: 'The description, the author bio, the categories and the keywords a store asks for.', roles: ['Author'], assetLabel: 'the description' },
    { key: 'press-kit', label: 'Press kit', hint: 'For reviewers and booksellers: the pitch, a sample chapter and the author photo.', roles: ['Author'], assetLabel: 'the press kit' },
  ],
  Design: [
    { key: 'key-art', label: 'Final artwork', hint: 'The finished work at full size, as an image.', roles: ['Graphic designer', 'Illustrator'], assetLabel: 'the artwork' },
    { key: 'picture-master', label: 'Print-ready file (PDF)', hint: 'Fonts outlined or embedded, with bleed and crop marks where it is printed.', roles: ['Graphic designer'], assetLabel: 'the print-ready PDF' },
    { key: 'stills', label: 'Mockups', hint: 'The work shown in place: on the shirt, the sign, the screen.', roles: ['Graphic designer'], assetLabel: 'the mockups' },
    { key: 'press-kit', label: 'Brand guidelines', hint: 'How the work is used: the mark and its space, colours, type and what not to do. Not a brand? The project owner can remove this step.', roles: ['Brand designer'], assetLabel: 'the guidelines' },
  ],
  Copywriting: [],
  'Blog / Newsletter': [],
  Notes: [],
};

export interface PathStepDef extends FinishStepDef { position: number }

/** The path of a format, in order, with this format's names. */
export function pathFor(format: string | null | undefined): PathStepDef[] {
  const entries = (format != null && Object.prototype.hasOwnProperty.call(FINISH_PATHS, format) ? FINISH_PATHS[format] : FILM);
  return entries.map((e, position) => {
    if (typeof e === 'object' && !Array.isArray(e)) {
      const o = e as Exclude<PathEntry, FinishKey | readonly [FinishKey, string]>;
      return { ...FINISH_STEPS[o.key], label: o.label, ...(o.hint ? { hint: o.hint } : {}), ...(o.roles ? { roles: o.roles } : {}), ...(o.assetLabel ? { assetLabel: o.assetLabel } : {}), position };
    }
    const [key, label] = typeof e === 'string' ? [e, null] : (e as readonly [FinishKey, string]);
    return { ...FINISH_STEPS[key], ...(label ? { label } : {}), position };
  });
}

/** The name a format gives a step. */
export function stepLabel(format: string | null | undefined, key: FinishKey): string {
  return pathFor(format).find((s) => s.key === key)?.label ?? FINISH_STEPS[key].label;
}

/** The steps of the format's path the project does not have yet, as rows to insert (positions after what is there). */
export function missingSteps(format: string | null | undefined, existing: ReadonlyArray<{ step_key: string | null; position: number }>): Array<{ kind: FinishKind; title: string; department: FinishDepartment; step_key: FinishKey; position: number }> {
  const have = new Set(existing.map((r) => r.step_key).filter(Boolean));
  const base = existing.reduce((m, r) => Math.max(m, r.position), -1) + 1;
  return pathFor(format).filter((s) => !have.has(s.key))
    .map((s, i) => ({ kind: s.kind, title: s.label, department: s.department, step_key: s.key, position: base + i }));
}

/** Anyone on the team may set a path up the first time; after that only the owner adds steps, even when all were removed (the
 *  database's rule). `setUpBefore` is null while that is not known, and then only the owner is offered it. */
export function canAddSteps(existing: ReadonlyArray<{ step_key: string | null }>, isOwner: boolean, setUpBefore: boolean | null): boolean {
  return isOwner || (setUpBefore === false && !existing.some((r) => r.step_key));
}

/**
 * What to say when setting the path up fails. 23505 is the one-step-per-key index: someone else set it up (or added the same steps) in
 * the meantime, so the steps are there and this is news, not an error.
 */
export function setUpFailure(e: unknown): { text: string; kind: 'info' | 'error'; alreadyThere: boolean } {
  if (typeof e === 'object' && e !== null && (e as { code?: unknown }).code === '23505') {
    return { text: 'The path was already set up by someone else. Here it is.', kind: 'info', alreadyThere: true };
  }
  return { text: e instanceof Error ? e.message : 'Could not set up the path', kind: 'error', alreadyThere: false };
}

/** A step holds one file: what to say when more than one was picked (null when only one was). */
export function oneFileNote(picked: number): string | null {
  return picked > 1 ? `A step takes one file: the first of the ${picked} you picked is attached.` : null;
}

/** Items typed by hand (no step key) that carry the name of a step the path would add: setting the path up would put a second one beside
 *  each. Returned so the person can be told, and keep or remove their own. Matching is by name, ignoring case and spacing. */
export function lookalikes(format: string | null | undefined, existing: ReadonlyArray<{ step_key: string | null; title: string }>, adding: ReadonlyArray<{ title: string }>): string[] {
  const norm = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();
  const names = new Set(adding.map((a) => norm(a.title)));
  return existing.filter((r) => !r.step_key && names.has(norm(r.title))).map((r) => r.title);
}

export const isFinishKey = (v: unknown): v is FinishKey => typeof v === 'string' && Object.prototype.hasOwnProperty.call(FINISH_STEPS, v);

// ── What stands between a step and Done ──────────────────────────

export type Blocker =
  | { code: string; kind: 'after'; key: FinishKey }
  | { code: string; kind: 'cut-locked' }
  | { code: string; kind: 'notes'; department: string; n: number }
  | { code: string; kind: 'spots'; n: number }
  | { code: string; kind: 'cues'; n: number }
  | { code: string; kind: 'vfx'; n: number }
  | { code: string; kind: 'vfx-none' }
  | { code: string; kind: 'asset' }
  | { code: string; kind: 'asset-kind' }
  | { code: string; kind: 'unknown' };

export function parseBlocker(code: string): Blocker {
  const [head, a, b] = code.split(':');
  const n = (v: string | undefined) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : 0; };
  if (head === 'after' && isFinishKey(a)) return { code, kind: 'after', key: a };
  if (head === 'cut-locked' || head === 'vfx-none' || head === 'asset' || head === 'asset-kind') return { code, kind: head } as Blocker;
  if (head === 'notes' && a && n(b)) return { code, kind: 'notes', department: a, n: n(b) };
  if ((head === 'spots' || head === 'cues' || head === 'vfx') && n(a)) return { code, kind: head, n: n(a) } as Blocker;
  return { code, kind: 'unknown' };
}

const DEPT_WORD: Record<string, string> = { edit: 'edit', sound: 'sound', music: 'music', color: 'colour', vfx: 'VFX', titles: 'titles', general: 'general' };
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** One sentence: what to do about it. */
export function blockerText(b: Blocker, ctx: { format?: string | null; step?: FinishKey } = {}): string {
  switch (b.kind) {
    case 'after': return `Waits on ${stepLabel(ctx.format, b.key)}`;
    case 'cut-locked': return 'Lock a cut first: the owner locks it on Cut review';
    case 'notes': return `${many(b.n, `${DEPT_WORD[b.department] ?? b.department} note`)} still open on the cuts`;
    case 'spots': return `${many(b.n, 'spotting item')} not approved yet`;
    case 'cues': return `${many(b.n, 'music cue')} not cleared yet`;
    case 'vfx': return `${many(b.n, 'VFX shot')} not approved yet`;
    case 'vfx-none': return 'No VFX shots are logged: log them. If the film has none, the project owner can remove this step';
    case 'asset': return `Attach ${(ctx.step && FINISH_STEPS[ctx.step].assetLabel) || 'the file'}`;
    case 'asset-kind': return 'The picture master has to be a video: attach the video file, not an image, sound or document';
    default: return 'Not finished yet';
  }
}

/** Where it is fixed; null when it is fixed right here, on the step (attach the file). */
export function blockerPlace(b: Blocker): Place | null {
  switch (b.kind) {
    case 'after': return PIPELINE;
    case 'cut-locked': case 'notes': return POST;
    case 'spots': return { kind: 'studio', tab: 'post', view: 'spotting' };
    case 'cues': return { kind: 'studio', tab: 'post', view: 'cues' };
    case 'vfx': case 'vfx-none': return { kind: 'studio', tab: 'post', view: 'vfx' };
    default: return null;
  }
}

/** The database's refusal ("This step is not finished yet", the codes in its detail) as a sentence; null for any other error. */
export function refusalText(err: { message?: string; details?: string | null } | null | undefined, ctx: { format?: string | null; step?: FinishKey } = {}): string | null {
  if (!err?.message || !/not finished yet/i.test(err.message)) return null;
  const codes = (err.details ?? '').split(/\s+/).filter(Boolean);
  if (!codes.length) return 'Not yet: this step is not finished.';
  return `Not yet: ${codes.map((c) => blockerText(parseBlocker(c), ctx)).join('; ')}.`;
}

// ── The steps as the project stands ──────────────────────────────

/** One step as `project_progress().finish` reports it. */
export interface FinishSignal { id: string; key: FinishKey; kind: FinishKind; status: string; assigned_to: string | null; blockers: string[] }

/** Tolerant reader for `project_progress().finish`: anything malformed is left out. */
export function toFinishSignals(raw: unknown): FinishSignal[] {
  if (!Array.isArray(raw)) return [];
  const out: FinishSignal[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== 'string' || !isFinishKey(o.key) || (o.kind !== 'stage' && o.kind !== 'deliverable')) continue;
    out.push({
      id: o.id, key: o.key, kind: o.kind, status: typeof o.status === 'string' ? o.status : 'todo',
      assigned_to: typeof o.assigned_to === 'string' ? o.assigned_to : null,
      blockers: Array.isArray(o.blockers) ? o.blockers.filter((b): b is string => typeof b === 'string') : [],
    });
  }
  return out;
}

export type StepState = 'done' | 'lapsed' | 'ready' | 'waiting' | 'needs';

export interface FinishStep {
  id: string;
  key: FinishKey;
  kind: FinishKind;
  label: string;
  hint: string;
  roles: string[];
  place: Place;
  optional: boolean;
  asset: boolean;
  /** What the file is ("the mix"), when it produces one. */
  assetLabel: string | null;
  status: string;
  assignedTo: string | null;
  /**
   * done: ticked and its proof holds · lapsed: ticked, but the proof is gone (a cut unlocked, a file deleted) · ready: nothing stands
   * in the way, tick it · waiting: a step it follows is not done · needs: its own work is not finished (notes, spots, cues, the file).
   */
  state: StepState;
  blockers: Array<{ code: string; text: string; place: Place | null }>;
}

const ORDER = (format: string | null | undefined) => new Map(pathFor(format).map((s) => [s.key, s.position]));

/** The project's steps in path order (stages first), each with its state and what still stands. */
export function finishSteps(signals: Pick<ProjectSignals, 'project_type' | 'finish'> | null | undefined): FinishStep[] {
  if (!signals) return [];
  const format = signals.project_type;
  const order = ORDER(format);
  const onPath = new Map(pathFor(format).map((p) => [p.key, p]));
  const rank = (s: FinishSignal) => (s.kind === 'stage' ? 0 : 1000) + (order.get(s.key) ?? 500);
  return [...signals.finish].sort((a, b) => rank(a) - rank(b)).map((f) => {
    // The format's own words for the step (its hint, who does it, what the file is) where it gives them.
    const def = onPath.get(f.key) ?? FINISH_STEPS[f.key];
    const parsed = f.blockers.map(parseBlocker);
    const done = f.status === 'done';
    const state: StepState = done ? (parsed.length ? 'lapsed' : 'done')
      : !parsed.length ? 'ready'
      : parsed.some((b) => b.kind === 'after') ? 'waiting' : 'needs';
    return {
      id: f.id, key: f.key, kind: f.kind, label: stepLabel(format, f.key), hint: def.hint, roles: def.roles, place: def.place,
      optional: !!def.optional, asset: def.asset, assetLabel: def.assetLabel ?? null, status: f.status, assignedTo: f.assigned_to, state,
      blockers: parsed.map((b) => ({ code: b.code, text: blockerText(b, { format, step: f.key }), place: blockerPlace(b) })),
    };
  });
}

/** The next thing to do on the path: the first step not done whose earlier steps are clear, else the first not done. */
export function nextStep(steps: readonly FinishStep[], kind?: FinishKind): FinishStep | null {
  const open = steps.filter((s) => s.state !== 'done' && (!kind || s.kind === kind));
  return open.find((s) => s.state !== 'waiting') ?? open[0] ?? null;
}

/** Whether a step is this person's: assigned to them, or their craft usually does it. The owner's part is all of it. */
export function isMine(step: Pick<FinishStep, 'roles' | 'assignedTo'>, me: { userId?: string | null; craft?: string | null; isOwner?: boolean }): boolean {
  if (me.isOwner) return true;
  if (me.userId && step.assignedTo === me.userId) return true;
  return !!me.craft && step.roles.includes(me.craft);
}

export function tally(steps: readonly FinishStep[]): { done: number; total: number } {
  return { done: steps.filter((s) => s.state === 'done').length, total: steps.length };
}

// ── Badges: what the path has earned, from the project's real state ─────

/**
 * The whole path's landmarks, concept to final: a phase cleared, the picture locked, the mix and the grade done, the master made,
 * everything delivered, the film out in the world. Each is earned from the same data as the checklist (never ticked by hand), and only
 * the ones this format has are listed. The shape is the writing loop's (`lib/writing/core.ts`).
 */
export function pathBadges(progress: ProjectProgress | null, steps: readonly FinishStep[], format?: string | null): Badge[] {
  if (!progress?.phased) return [];
  const out: Badge[] = [];
  const phase = (id: string) => progress.phases.find((p) => p.id === id);
  const milestone = (id: string) => progress.phases.flatMap((p) => p.milestones).find((m) => m.id === id);
  const cleared = (id: string, badge: string, label: string, hint: string) => {
    const p = phase(id);
    if (p && p.total > 0) out.push({ id: badge, label, hint, earned: p.done === p.total });
  };
  cleared('development', 'story', 'Story found', `Every ${phase('development')?.label ?? 'Development'} milestone done`);
  cleared('pre-production', 'ready-to-shoot', 'Ready to shoot', `Every ${phase('pre-production')?.label ?? 'Pre-Production'} milestone done`);
  const wrap = milestone('wrap-all');
  if (wrap) out.push({ id: 'wrapped', label: 'That’s a wrap', hint: 'Every scene wrapped', earned: wrap.done });
  const path = pathFor(format);
  const step = (key: FinishKey, id: string, label: string, hint: string) => {
    if (!path.some((s) => s.key === key)) return;
    out.push({ id, label, hint, earned: steps.some((s) => s.key === key && s.state === 'done') });
  };
  // Picture lock is earned by the step; a project that has not set the path up earns it by the locked cut alone.
  if (path.some((s) => s.key === 'picture-lock')) {
    const hasStep = steps.some((s) => s.key === 'picture-lock');
    out.push({ id: 'locked', label: 'Picture locked', hint: 'A cut locked and the picture-lock step done',
      earned: hasStep ? steps.some((s) => s.key === 'picture-lock' && s.state === 'done') : !!milestone('cut-locked')?.done });
  }
  step('sound-mix', 'mixed', 'Mixed', 'The sound mix done and attached');
  step('colour-grade', 'graded', 'Graded', 'The grade done and attached');
  step('master', 'mastered', 'Mastered', 'The master made and attached');
  const deliver = milestone('deliverables');
  if (deliver) out.push({ id: 'delivered', label: 'Delivered', hint: 'Every deliverable done', earned: deliver.done });
  const share = milestone('share');
  const festival = milestone('festival');
  // A milestone that does not apply to this project reads as done in the counts; it never earns a badge.
  const earned = (m: typeof share) => !!m && !m.notFor && m.done;
  if (share || festival) out.push({ id: 'out', label: 'Out in the world', hint: festival && !festival.notFor ? 'Shared by link or publicly, or sent to a festival' : 'Shared by link or publicly', earned: earned(share) || earned(festival) });
  return out;
}
