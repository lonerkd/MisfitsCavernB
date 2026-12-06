// A deliverable's file, checked against what that deliverable usually has to be: a master is HD picture, a social cut is vertical and
// short, stems are audio, a subtitle file is an .srt. It reads only what the library already knows about the file (kind, size in pixels,
// running time, name), so nothing is fetched. A check says what is wrong in plain words, or that it cannot tell yet; it never blocks.
// Pure.

import type { DeliverableKey } from './finish';

/** The part of a library file a check reads. */
export interface SpecFile {
  kind: string;
  title?: string | null;
  mime_type?: string | null;
  width?: number | null;
  height?: number | null;
  duration_seconds?: number | null;
}

export interface SpecResult { checked: boolean; problems: string[] }

interface Spec {
  kind: 'video' | 'audio' | 'image' | 'subtitle';
  /** The short side, in pixels, at least. */
  minShort?: number;
  /** The picture must be taller than wide / wider than tall. */
  orientation?: 'vertical' | 'landscape';
  maxSeconds?: number;
  minSeconds?: number;
}

const SPECS: Partial<Record<DeliverableKey, Spec>> = {
  'picture-master': { kind: 'video', minShort: 1080, orientation: 'landscape', minSeconds: 1 },
  trailer: { kind: 'video', minShort: 720, orientation: 'landscape', maxSeconds: 210 },
  screener: { kind: 'video', minShort: 720 },
  'social-cut': { kind: 'video', minShort: 720, orientation: 'vertical', maxSeconds: 90 },
  cutdowns: { kind: 'video', minShort: 720, maxSeconds: 30 },
  'audio-stems': { kind: 'audio', minSeconds: 1 },
  'episode-file': { kind: 'audio', minSeconds: 1 },
  subtitles: { kind: 'subtitle' },
  captions: { kind: 'subtitle' },
  'key-art': { kind: 'image', minShort: 1000 },
  thumbnail: { kind: 'image', minShort: 720, orientation: 'landscape' },
};

const KIND_WORD: Record<Spec['kind'], string> = { video: 'a video', audio: 'an audio file', image: 'an image', subtitle: 'a subtitle (.srt) file' };

/** Whether this deliverable has a check at all. */
export function hasSpec(key: DeliverableKey): boolean {
  return key in SPECS;
}

const pos = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

export function checkDeliverable(key: DeliverableKey, file: SpecFile): SpecResult {
  const spec = SPECS[key];
  if (!spec) return { checked: false, problems: [] };
  const problems: string[] = [];

  if (spec.kind === 'subtitle') {
    const named = /\.srt$/i.test((file.title ?? '').trim());
    const mime = /subrip|text\/(plain|srt)/i.test(file.mime_type ?? '');
    if (!named && !mime) problems.push('Not an .srt file (its name does not end in .srt).');
    return { checked: true, problems };
  }

  if (file.kind !== spec.kind) {
    problems.push(`This should be ${KIND_WORD[spec.kind]}, but the file is ${file.kind === 'link' ? 'a link' : KIND_WORD[file.kind as Spec['kind']] ?? `a ${file.kind}`}.`);
    return { checked: true, problems };
  }

  if (spec.minShort || spec.orientation) {
    if (!pos(file.width) || !pos(file.height)) return { checked: false, problems: ['The size of this file is not known, so its picture cannot be checked.'] };
    if (spec.minShort && Math.min(file.width, file.height) < spec.minShort) problems.push(`Smaller than expected: ${file.width} × ${file.height}, wanted at least ${spec.minShort} pixels on the short side.`);
    if (spec.orientation === 'vertical' && file.height <= file.width) problems.push(`Not vertical: ${file.width} × ${file.height}.`);
    if (spec.orientation === 'landscape' && file.width <= file.height) problems.push(`Not landscape: ${file.width} × ${file.height}.`);
  }

  if (spec.maxSeconds || spec.minSeconds) {
    if (!pos(file.duration_seconds)) problems.push('Its running time is not known.');
    else {
      if (spec.maxSeconds && file.duration_seconds > spec.maxSeconds) problems.push(`Runs ${clock(file.duration_seconds)}, longer than the ${clock(spec.maxSeconds)} this usually runs.`);
      if (spec.minSeconds && file.duration_seconds < spec.minSeconds) problems.push('Runs under a second.');
    }
  }
  return { checked: true, problems };
}
