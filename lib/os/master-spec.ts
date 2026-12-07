// A master file's own facts (from `lib/media/probe.ts` and `lib/media/loudness.ts`) against what a delivery usually asks: a frame rate
// that is a real one, a codec a post house takes, stereo or 5.1 sound at 48 kHz, a loudness near the broadcast target and no clipping.
// Like `deliverable-specs.ts` it says what is off in plain words and never blocks a step: a platform's own spec can differ, so these are
// the usual numbers, named as such. Pure.

import type { Probe } from '@/lib/media/probe';
import type { Loudness } from '@/lib/media/loudness';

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
export const PEAK_CEILING = -1; // dBFS, sample peak

export interface MasterSpecResult { notes: string[]; problems: string[] }

export interface MasterCheckOptions { /** `master` deliveries are held to a mastering codec; others (screener, trailer) to a viewing one. */ mastering: boolean; /** The project's frame rate, when it is set. */ projectFps?: number | null }

export function checkMasterFile(probe: Probe, loud: Loudness | null, opts: MasterCheckOptions): MasterSpecResult {
  const notes: string[] = []; const problems: string[] = [];
  const v = probe.video;
  if (v) {
    notes.push(`${v.codec}, ${v.width} × ${v.height}${v.fps ? `, ${v.fps} fps` : ''}`);
    if (v.fps === null) problems.push('Its frame rate could not be read.');
    else if (!isStandardFps(v.fps)) problems.push(`${v.fps} fps is not a standard frame rate (23.976, 24, 25, 29.97, 30, 50, 59.94, 60).`);
    else if (opts.projectFps && !near(v.fps, opts.projectFps)) problems.push(`${v.fps} fps, but the project shoots ${opts.projectFps}.`);
    if (opts.mastering && !MASTER_CODECS.test(v.codec)) problems.push(`${v.codec} is a delivery codec; a master is usually ProRes or DNxHR.`);
    if (!opts.mastering && !SCREEN_CODECS.test(v.codec)) problems.push(`${v.codec} may not play everywhere; H.264 plays on most things.`);
  }
  const a = probe.audio;
  if (!a && v) problems.push('The file has no sound track.');
  if (a) {
    notes.push(`${a.codec}${a.channels ? `, ${a.channels} ch` : ''}${a.sampleRate ? `, ${a.sampleRate / 1000} kHz` : ''}`);
    if (a.sampleRate && a.sampleRate !== 48000 && opts.mastering) problems.push(`Sound is ${a.sampleRate / 1000} kHz; film and TV deliveries are 48 kHz.`);
    if (a.channels && ![1, 2, 6, 8].includes(a.channels)) problems.push(`${a.channels} sound channels is an unusual layout (stereo, 5.1 or 7.1).`);
  }
  if (loud) {
    if (loud.lufs === null) notes.push('Loudness could not be measured (too quiet or too short).');
    else {
      notes.push(`Loudness ${loud.lufs} LUFS`);
      if (Math.abs(loud.lufs - LOUDNESS_TARGET) > LOUDNESS_TOLERANCE) problems.push(`Loudness is ${loud.lufs} LUFS; broadcast usually asks ${LOUDNESS_TARGET} ± ${LOUDNESS_TOLERANCE} (streaming and festivals often take -23 to -16).`);
    }
    if (loud.peakDb !== null && loud.peakDb > PEAK_CEILING) problems.push(`Sound peaks at ${loud.peakDb} dBFS; keep peaks under ${PEAK_CEILING}.`);
  }
  return { notes, problems };
}
