// A master file's own facts (from `lib/media/probe.ts` and `lib/media/loudness.ts`) against what a delivery usually asks: a frame rate
// that is a real one, a codec a post house takes, stereo or 5.1 sound at 48 kHz, a loudness near the broadcast target and no clipping.
// Like `deliverable-specs.ts` it says what is off in plain words and never blocks a step: a platform's own spec can differ, so these are
// the usual numbers, named as such. Pure.

import type { Probe } from '@/lib/media/probe';
import type { Loudness } from '@/lib/media/loudness';
import type { Answers } from '@/lib/brief/core';

/** Frame rates deliveries use, with the name people call them by. */
export const STANDARD_FPS: ReadonlyArray<readonly [number, string]> = [
  [23.976, '23.976'], [24, '24'], [25, '25'], [29.97, '29.97'], [30, '30'], [48, '48'], [50, '50'], [59.94, '59.94'], [60, '60'],
];
const near = (a: number, b: number) => Math.abs(a - b) < 0.02;
export const isStandardFps = (fps: number): boolean => STANDARD_FPS.some(([f]) => near(f, fps));

/** Picture codecs a master is usually delivered in. H.264 and HEVC are for screeners and web, not for a master. */
const MASTER_CODECS = /^(ProRes|DNx)/;
const SCREEN_CODECS = /^(H\.264|H\.265|ProRes|DNx|AV1|VP9)/;
export const LOUDNESS_TARGET = -24; // LKFS, the US broadcast target (ATSC A/85); EBU R128 is -23
export const LOUDNESS_TOLERANCE = 2;
export const PEAK_CEILING = -1; // dBTP (true peak) where it was measured, else dBFS sample peak
export const BROADCAST_PEAK_CEILING = -2; // dBTP, ATSC A/85
export const ONLINE_LOUDNESS = -14; // LUFS, where YouTube, Spotify and the rest turn a louder file down to

export interface MasterSpecResult { notes: string[]; problems: string[] }

/** What "About this project" says a master should be (the brief's frame rate, frame, sound mix and where it is released). */
export interface DeliveryTargets {
  /** The project's frame rate (the `frame_rate` answer). */
  projectFps: number | null;
  /** Sound channels the mix answer means: stereo 2, 5.1 six. Atmos masters vary, so none. */
  channels: number | null;
  /** The frame the project chose, as width over height, and its name. */
  aspect: { ratio: number; name: string } | null;
  /** The loudness the release asks, and where that number comes from. */
  loudness: { target: number; source: string };
  /** The highest true peak the release takes, in dBTP. */
  peakCeiling: number;
}

const ASPECTS: Record<string, [number, string]> = {
  scope: [2.39, '2.39:1'], flat: [1.85, '1.85:1'], hd: [16 / 9, '16:9'], academy: [4 / 3, '4:3'], vertical: [9 / 16, '9:16'], square: [1, '1:1'],
};
const ONLINE = new Set(['youtube', 'vimeo', 'social', 'podcast']);
const one = (a: Answers, key: string): string | null => { const v = a[key]; return typeof v === 'string' ? v : null; };
const many = (a: Answers, key: string): string[] => { const v = a[key]; return Array.isArray(v) ? v : typeof v === 'string' ? [v] : []; };

/** Read the targets off the brief's answers; a question not answered leaves the usual number in place. */
export function deliveryTargets(answers: Answers | null | undefined): DeliveryTargets {
  const a = answers ?? {};
  const fpsId = one(a, 'frame_rate');
  const fps = fpsId ? Number(fpsId.replace('_', '.')) : NaN;
  const mix = one(a, 'sound_mix');
  const aspectId = one(a, 'aspect');
  const platforms = many(a, 'platforms');
  const broadcast = platforms.includes('broadcast');
  const onlineOnly = platforms.length > 0 && platforms.every((p) => ONLINE.has(p));
  return {
    projectFps: Number.isFinite(fps) && fps > 0 ? fps : null,
    channels: mix === 'stereo' ? 2 : mix === 'surround' ? 6 : null,
    aspect: aspectId && ASPECTS[aspectId] ? { ratio: ASPECTS[aspectId][0], name: ASPECTS[aspectId][1] } : null,
    loudness: broadcast ? { target: LOUDNESS_TARGET, source: 'TV broadcast asks' }
      : onlineOnly ? { target: ONLINE_LOUDNESS, source: 'online platforms play at about' }
      : { target: LOUDNESS_TARGET, source: 'broadcast usually asks' },
    peakCeiling: broadcast ? BROADCAST_PEAK_CEILING : PEAK_CEILING,
  };
}

export interface MasterCheckOptions {
  /** `master` deliveries are held to a mastering codec; others (screener, trailer) to a viewing one. */ mastering: boolean;
  /** The project's frame rate, when it is set. */ projectFps?: number | null;
  /** What the project's own answers ask of it; left out, the usual numbers. Its frame rate wins over `projectFps`. */ targets?: DeliveryTargets;
}

export function checkMasterFile(probe: Probe, loud: Loudness | null, opts: MasterCheckOptions): MasterSpecResult {
  const notes: string[] = []; const problems: string[] = [];
  const t = opts.targets;
  const projectFps = t?.projectFps ?? opts.projectFps ?? null;
  const v = probe.video;
  if (v) {
    notes.push(`${v.codec}, ${v.width} × ${v.height}${v.fps ? `, ${v.fps} fps` : ''}`);
    if (v.fps === null) problems.push('Its frame rate could not be read.');
    else if (!isStandardFps(v.fps)) problems.push(`${v.fps} fps is not a standard frame rate (23.976, 24, 25, 29.97, 30, 50, 59.94, 60).`);
    else if (projectFps && !near(v.fps, projectFps)) problems.push(`${v.fps} fps, but the project shoots ${projectFps}.`);
    if (t?.aspect && v.width > 0 && v.height > 0) {
      const ratio = v.width / v.height;
      const off = Math.abs(ratio - t.aspect.ratio) / t.aspect.ratio > 0.03;
      const sideways = (ratio < 1) !== (t.aspect.ratio < 1) && Math.abs(ratio - 1) > 0.03 && Math.abs(t.aspect.ratio - 1) > 0.03;
      if (sideways) problems.push(`The frame is ${v.width} × ${v.height}, but the project is ${t.aspect.name}.`);
      else if (off && t.aspect.ratio > ratio && ratio > 1) notes.push(`A ${t.aspect.name} picture in this frame is letterboxed (bars above and below).`);
      else if (off) problems.push(`The frame is ${v.width} × ${v.height}, but the project is ${t.aspect.name}.`);
    }
    if (opts.mastering && !MASTER_CODECS.test(v.codec)) problems.push(`${v.codec} is a delivery codec; a master is usually ProRes or DNxHR.`);
    if (!opts.mastering && !SCREEN_CODECS.test(v.codec)) problems.push(`${v.codec} may not play everywhere; H.264 plays on most things.`);
  }
  const a = probe.audio;
  if (!a && v) problems.push('The file has no sound track.');
  if (a) {
    notes.push(`${a.codec}${a.channels ? `, ${a.channels} ch` : ''}${a.sampleRate ? `, ${a.sampleRate / 1000} kHz` : ''}`);
    if (a.sampleRate && a.sampleRate !== 48000 && opts.mastering) problems.push(`Sound is ${a.sampleRate / 1000} kHz; film and TV deliveries are 48 kHz.`);
    if (a.channels && ![1, 2, 6, 8].includes(a.channels)) problems.push(`${a.channels} sound channels is an unusual layout (stereo, 5.1 or 7.1).`);
    else if (a.channels && t?.channels && opts.mastering && a.channels !== t.channels) problems.push(`The sound has ${a.channels} channels, but the project's mix is ${t.channels === 2 ? 'stereo' : '5.1'} (${t.channels}).`);
  }
  if (loud) {
    const target = t?.loudness ?? { target: LOUDNESS_TARGET, source: 'broadcast usually asks' };
    const ceiling = t?.peakCeiling ?? PEAK_CEILING;
    if (loud.lufs === null) notes.push('Loudness could not be measured (too quiet or too short).');
    else {
      notes.push(`Loudness ${loud.lufs} LUFS`);
      if (Math.abs(loud.lufs - target.target) > LOUDNESS_TOLERANCE) {
        problems.push(`Loudness is ${loud.lufs} LUFS; ${target.source} ${target.target} ± ${LOUDNESS_TOLERANCE}${t ? '' : ' (streaming and festivals often take -23 to -16)'}.`);
      }
    }
    if (loud.truePeakDb != null) {
      notes.push(`True peak ${loud.truePeakDb} dBTP`);
      if (loud.truePeakDb > ceiling) problems.push(`Sound peaks at ${loud.truePeakDb} dBTP between samples; keep the true peak under ${ceiling}.`);
    } else if (loud.peakDb !== null && loud.peakDb > ceiling) problems.push(`Sound peaks at ${loud.peakDb} dBFS; keep peaks under ${ceiling}.`);
  }
  return { notes, problems };
}
