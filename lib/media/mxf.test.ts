import { describe, expect, it } from 'vitest';
import { probeMedia, type Reader } from './probe';
import { mxfPictureCodec } from './mxf';

// MXF by hand: a KLV is a sixteen-byte key, a BER length and the value; a descriptor's value is a local set of
// two-byte tags and two-byte lengths.
const ber = (n: number): number[] => (n < 0x80 ? [n] : [0x83, (n >> 16) & 255, (n >> 8) & 255, n & 255]);
const kl = (key: number[], value: number[]): number[] => [...key, ...ber(value.length), ...value];
const u16 = (n: number) => [(n >> 8) & 255, n & 255];
const u32 = (n: number) => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
const u64 = (n: number) => [0, 0, 0, 0, ...u32(n)];
const item = (tag: number, value: number[]) => [...u16(tag), ...u16(value.length), ...value];
const rational = (num: number, den: number) => [...u32(num), ...u32(den)];

const PARTITION = (kind: number) => [0x06, 0x0e, 0x2b, 0x34, 0x02, 0x05, 0x01, 0x01, 0x0d, 0x01, 0x02, 0x01, 0x01, kind, 0x04, 0x00];
const PRIMER = [0x06, 0x0e, 0x2b, 0x34, 0x02, 0x05, 0x01, 0x01, 0x0d, 0x01, 0x02, 0x01, 0x01, 0x05, 0x01, 0x00];
const SET = (type: number) => [0x06, 0x0e, 0x2b, 0x34, 0x02, 0x53, 0x01, 0x01, 0x0d, 0x01, 0x01, 0x01, 0x01, 0x01, type, 0x00];
const FILL = [0x06, 0x0e, 0x2b, 0x34, 0x01, 0x01, 0x01, 0x02, 0x03, 0x01, 0x02, 0x10, 0x01, 0x00, 0x00, 0x00];
const ESSENCE = [0x06, 0x0e, 0x2b, 0x34, 0x01, 0x02, 0x01, 0x01, 0x0d, 0x01, 0x03, 0x01, 0x15, 0x01, 0x05, 0x01];
const coding = (b11: number, b12: number, b13: number, b14: number) =>
  [0x06, 0x0e, 0x2b, 0x34, 0x04, 0x01, 0x01, 0x0d, 0x04, 0x01, 0x02, b11, b12, b13, b14, 0x00];

const PRORES_HQ = coding(0x02, 0x03, 0x06, 0x04);
const DNXHD = coding(0x02, 0x71, 0x01, 0x00);

/** An MXF file: the header partition pack, the primer, the descriptors, then an essence element left too large to read. */
function mxf(sets: number[][], opts: { fill?: number } = {}): Uint8Array {
  const metadata = [...kl(PRIMER, new Array(8).fill(0)), ...sets.flat()];
  const pack = new Array(88).fill(0);
  u64(metadata.length).forEach((v, i) => { pack[32 + i] = v; });
  const fill = opts.fill ? kl(FILL, new Array(opts.fill).fill(0)) : [];
  return Uint8Array.from([...kl(PARTITION(0x02), pack), ...fill, ...metadata, ...kl(ESSENCE, new Array(400).fill(7))]);
}
const picture = (type: number, o: { codec?: number[]; w: number; h: number; fps: [number, number]; frames: number; layout?: number }) =>
  kl(SET(type), [
    ...item(0x3001, rational(...o.fps)), ...item(0x3002, u64(o.frames)),
    ...item(0x3203, u32(o.w)), ...item(0x3202, u32(o.h)),
    ...(o.layout !== undefined ? item(0x320c, [o.layout]) : []),
    ...(o.codec ? item(0x3201, o.codec) : []),
  ]);
const sound = (type: number, ch: number, rate: number, fps: [number, number], frames: number) =>
  kl(SET(type), [...item(0x3001, rational(...fps)), ...item(0x3002, u64(frames)), ...item(0x3d03, rational(rate, 1)), ...item(0x3d07, u32(ch))]);
const readerOf = (b: Uint8Array): Reader => async (s, l) => b.slice(s, s + l);

describe('probeMedia on MXF', () => {
  it('reads a ProRes HQ master with broadcast-wave sound: codec, 23.976 fps, size, channels and length', async () => {
    const b = mxf([
      picture(0x28, { codec: PRORES_HQ, w: 1920, h: 1080, fps: [24000, 1001], frames: 2158, layout: 0 }),
      sound(0x48, 2, 48000, [24000, 1001], 2158),
    ], { fill: 40 });
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.probe.container).toBe('mxf');
    expect(r.probe.video).toMatchObject({ codec: 'ProRes 422 HQ', width: 1920, height: 1080, fps: 23.976 });
    expect(r.probe.audio).toMatchObject({ codec: 'PCM', channels: 2, sampleRate: 48000 });
    expect(r.probe.seconds).toBeCloseTo(90.007, 2);
  });

  it('names DNxHD and doubles an interlaced field height', async () => {
    const b = mxf([picture(0x28, { codec: DNXHD, w: 1920, h: 540, fps: [25, 1], frames: 250, layout: 1 })]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok && r.probe.video).toMatchObject({ codec: 'DNxHD / DNxHR', width: 1920, height: 1080, fps: 25, seconds: 10 });
    expect(r.ok && r.probe.audio).toBeNull();
  });

  it('reads AES3 sound alone', async () => {
    const b = mxf([sound(0x47, 8, 48000, [25, 1], 100)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok && r.probe.audio).toMatchObject({ codec: 'PCM (AES3)', channels: 8, sampleRate: 48000 });
    expect(r.ok && r.probe.seconds).toBe(4);
  });

  it('says so when the header names no picture or sound', async () => {
    const b = mxf([]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/names no picture or sound/);
  });

  it('refuses a file that does not open with a header partition', async () => {
    const b = Uint8Array.from([...kl(PARTITION(0x03), new Array(88).fill(0)), ...new Array(40).fill(0)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/header partition/);
  });

  it('says unreadable, not a crash, when the partition pack is too short to hold its header byte count', async () => {
    const b = Uint8Array.from([...kl(PARTITION(0x02), new Array(20).fill(0)), ...new Array(40).fill(0)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/header could not be read/);
  });

  it('reads the picture codec labels it knows and nothing it does not', () => {
    const at = (ul: number[]) => mxfPictureCodec(Uint8Array.from(ul), 0);
    expect(at(coding(0x02, 0x03, 0x06, 0x06))).toBe('ProRes 4444 XQ');
    expect(at(coding(0x02, 0x01, 0x31, 0x00))).toBe('H.264');
    expect(at(coding(0x02, 0x01, 0x32, 0x00))).toBe('H.265 (HEVC)');
    expect(at(coding(0x02, 0x03, 0x01, 0x01))).toBe('JPEG 2000');
    expect(at(coding(0x01, 0x7f, 0x00, 0x00))).toBe('Uncompressed');
    expect(at(coding(0x02, 0x55, 0x00, 0x00))).toBe('Unknown codec');
  });
});
