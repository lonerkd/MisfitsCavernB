import { describe, expect, it } from 'vitest';
import { probeMedia, type Reader } from './probe';
import { measureLoudness, truePeak } from './loudness';

const enc = (s: string) => Array.from(s).map((c) => c.charCodeAt(0));
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n: number) => [(n >>> 8) & 255, n & 255];
const box = (type: string, ...parts: number[][]): number[] => { const body = parts.flat(); return [...u32(8 + body.length), ...enc(type), ...body]; };

function videoTrak(codec: string, w: number, h: number, ts: number, samples: number, delta: number) {
  const entry = box(codec, new Array(24).fill(0), u16(w), u16(h), new Array(50).fill(0));
  return box('trak', box('mdia',
    box('mdhd', [0, 0, 0, 0], u32(0), u32(0), u32(ts), u32(samples * delta), [0, 0, 0, 0]),
    box('hdlr', [0, 0, 0, 0], u32(0), enc('vide'), new Array(12).fill(0)),
    box('minf', box('stbl', box('stsd', [0, 0, 0, 0], u32(1), entry), box('stts', [0, 0, 0, 0], u32(1), u32(samples), u32(delta))))));
}
function audioTrak(codec: string, ch: number, rate: number) {
  const entry = box(codec, new Array(16).fill(0), u16(ch), u16(16), u16(0), u16(0), u16(rate), u16(0));
  return box('trak', box('mdia',
    box('mdhd', [0, 0, 0, 0], u32(0), u32(0), u32(48000), u32(48000 * 10), [0, 0, 0, 0]),
    box('hdlr', [0, 0, 0, 0], u32(0), enc('soun'), new Array(12).fill(0)),
    box('minf', box('stbl', box('stsd', [0, 0, 0, 0], u32(1), entry)))));
}
const file = (moovFirst: boolean, ...traks: number[][]) => {
  const ftyp = box('ftyp', enc('qt  '), u32(0), enc('qt  '));
  const moov = box('moov', box('mvhd', [0, 0, 0, 0], u32(0), u32(0), u32(1000), u32(10000), new Array(80).fill(0)), ...traks);
  const mdat = box('mdat', new Array(1000).fill(7));
  return Uint8Array.from(moovFirst ? [...ftyp, ...moov, ...mdat] : [...ftyp, ...mdat, ...moov]);
};
const readerOf = (b: Uint8Array): Reader => async (s, l) => b.slice(s, s + l);

describe('probeMedia', () => {
  it('reads a ProRes picture and PCM sound, header at the end', async () => {
    const b = file(false, videoTrak('apch', 1920, 1080, 24000, 240, 1000), audioTrak('sowt', 2, 48000));
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.probe.container).toBe('mov');
    expect(r.probe.seconds).toBe(10);
    expect(r.probe.video).toMatchObject({ codec: 'ProRes 422 HQ', width: 1920, height: 1080, fps: 24 });
    expect(r.probe.audio).toMatchObject({ codec: 'PCM (little-endian)', channels: 2, sampleRate: 48000 });
  });
  it('reads 23.976 from the timing table', async () => {
    const b = file(true, videoTrak('avc1', 3840, 2160, 24000, 240, 1001));
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok && r.probe.video?.fps).toBe(23.976);
    expect(r.ok && r.probe.video?.codec).toBe('H.264');
  });
  it('refuses what is not an MP4 or MOV, and a file with no header', async () => {
    const junk = Uint8Array.from([...u32(40), ...enc('RIFF'), ...new Array(40).fill(1)]);
    expect((await probeMedia(readerOf(junk), junk.length)).ok).toBe(false);
    const nohead = Uint8Array.from([...box('ftyp', enc('isom'), u32(0)), ...box('mdat', new Array(100).fill(0))]);
    const r = await probeMedia(readerOf(nohead), nohead.length);
    expect(r.ok).toBe(false);
  });
  it('is not fooled by a lying box size', async () => {
    const b = Uint8Array.from([...box('ftyp', enc('isom'), u32(0)), ...u32(4_000_000_000), ...enc('moov'), 1, 2, 3, 4]);
    expect((await probeMedia(readerOf(b), b.length)).ok).toBe(false);
  });
});

describe('measureLoudness', () => {
  const sine = (amp: number, rate: number, seconds: number) => Float32Array.from({ length: rate * seconds }, (_, i) => amp * Math.sin((2 * Math.PI * 997 * i) / rate));
  it('puts a -20 dBFS stereo sine near -20 LUFS', () => {
    const s = sine(0.1, 48000, 5);
    const r = measureLoudness([s, s], 48000);
    expect(r.lufs).toBeGreaterThan(-20.5); expect(r.lufs).toBeLessThan(-19.5);
    expect(r.peakDb).toBe(-20);
  });
  it('is 6 dB louder at double the level, at another rate too', () => {
    const a = measureLoudness([sine(0.05, 44100, 4)], 44100).lufs!;
    const b = measureLoudness([sine(0.1, 44100, 4)], 44100).lufs!;
    expect(b - a).toBeGreaterThan(5.8); expect(b - a).toBeLessThan(6.2);
  });
  it('gates out silence and says nothing of a clip that is too short or empty', () => {
    const quiet = new Float32Array(48000 * 5);
    expect(measureLoudness([quiet], 48000).lufs).toBeNull();
    expect(measureLoudness([sine(0.1, 48000, 0.2)], 48000).lufs).toBeNull();
    expect(measureLoudness([], 48000)).toEqual({ lufs: null, peakDb: null, truePeakDb: null });
  });
});

describe('truePeak', () => {
  it('finds the peak between samples that the samples miss', () => {
    // A quarter-rate sine sampled 45° off its crest: every sample is 0.707, the wave itself reaches 1 (3 dB over).
    const n = 4800;
    const s = Float32Array.from({ length: n }, (_, i) => Math.sin((Math.PI / 2) * i + Math.PI / 4));
    const r = measureLoudness([s], 48000);
    expect(r.peakDb).toBeCloseTo(-3, 0);
    expect(r.truePeakDb!).toBeGreaterThan(-0.3);
    expect(r.truePeakDb!).toBeLessThan(0.3);
  });
  it('is the sample peak where the wave is slow', () => {
    const s = Float32Array.from({ length: 48000 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 100 * i) / 48000));
    expect(20 * Math.log10(truePeak(s))).toBeCloseTo(20 * Math.log10(0.5), 1);
  });
  it('reads nothing from silence', () => { expect(truePeak(new Float32Array(100))).toBe(0); });
});
