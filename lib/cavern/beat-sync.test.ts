import { describe, expect, it } from 'vitest';
import { createBeatTracker, createTempoTracker, levelsOf, paceForTempo } from './audio';

// G4: the whole listening chain on synthetic audio. A kick-drum train is built as the analyser would see it (a byte
// spectrum per 60 fps frame: a decaying low-end burst on each beat, a quiet pad underneath), then fed through
// levelsOf -> createBeatTracker -> createTempoTracker -> paceForTempo exactly as the cave's frame loop does.
const SR = 48000, FFT = 1024, FPS = 60;

function frame(bassLevel: number): Uint8Array {
  return Uint8Array.from({ length: FFT / 2 }, (_, i) => {
    const hz = (i * SR) / FFT;
    if (hz < 250) return Math.round(bassLevel * 255);
    if (hz < 2000) return 25; // a quiet pad
    return 0;
  });
}

/** Runs `seconds` of a kick at `bpm`; returns the beats the pipeline noted and the last tempo it settled on. */
function run(bpm: number, seconds: number, kick = true) {
  const beats = createBeatTracker();
  const tempo = createTempoTracker();
  const period = 60 / bpm;
  let bpmRead: number | null = null;
  let noted = 0;
  let prevPulse = 0;
  for (let n = 0; n < seconds * FPS; n++) {
    const t = n / FPS;
    const sinceKick = kick ? t % period : 99;
    const bass = kick ? 0.12 + 0.8 * Math.exp(-sinceKick * 14) : 0.12;
    const lv = levelsOf(frame(bass), SR, FFT);
    const pulse = beats.update(lv.bass, 1 / FPS);
    if (pulse === 1 && prevPulse < 1) {
      noted++;
      bpmRead = tempo.beat(t) ?? bpmRead;
    }
    prevPulse = pulse;
  }
  return { noted, bpmRead };
}

describe('beat sync on synthetic audio', () => {
  it.each([90, 120, 140])('finds a steady %i BPM kick within a few BPM and paces the runner to it', (bpm) => {
    const { noted, bpmRead } = run(bpm, 12);
    expect(noted).toBeGreaterThanOrEqual(Math.floor((12 * bpm) / 60) - 2);
    expect(bpmRead).not.toBeNull();
    expect(Math.abs((bpmRead as number) - bpm)).toBeLessThanOrEqual(4);
    const pace = paceForTempo(bpmRead);
    expect(pace).toBeGreaterThanOrEqual(0.8);
    expect(pace).toBeLessThanOrEqual(1.25);
    expect(pace).toBeCloseTo(paceForTempo(bpm), 1);
  });

  it('makes no beats and no tempo from a steady drone, and keeps the cave’s own pace', () => {
    const { noted, bpmRead } = run(120, 12, false);
    expect(noted).toBe(0);
    expect(bpmRead).toBeNull();
    expect(paceForTempo(bpmRead)).toBe(1);
  });
});
