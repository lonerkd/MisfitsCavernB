import { describe, expect, it } from 'vitest';
import { probeMedia, type Reader } from './probe';

// EBML by hand: an ID is its bytes as written (marker kept), a size a one- to eight-byte VINT.
const size = (n: number): number[] => {
  if (n < 0x7f) return [0x80 | n];
  if (n < 0x3fff) return [0x40 | (n >> 8), n & 255];
  return [0x01, ...Array.from({ length: 7 }, (_, i) => Math.floor(n / 256 ** (6 - i)) & 255)];
};
const idBytes = (id: number): number[] => { const out: number[] = []; let v = id; while (v > 0) { out.unshift(v & 255); v = Math.floor(v / 256); } return out; };
const el = (id: number, ...body: number[][]): number[] => { const b = body.flat(); return [...idBytes(id), ...size(b.length), ...b]; };
const uintB = (n: number, len = 4): number[] => Array.from({ length: len }, (_, i) => Math.floor(n / 256 ** (len - 1 - i)) & 255);
const strB = (s: string): number[] => Array.from(s).map((c) => c.charCodeAt(0));
const f64 = (x: number): number[] => { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, x); return Array.from(new Uint8Array(d.buffer)); };
const f32 = (x: number): number[] => { const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, x); return Array.from(new Uint8Array(d.buffer)); };

const header = (doc: string) => el(0x1a45dfa3, el(0x4282, strB(doc)));
const info = el(0x1549a966, el(0x2ad7b1, uintB(1_000_000)), el(0x4489, f64(90_500)));
const videoTrack = (codec: string, w: number, h: number, frameNs: number, priv?: string) => el(0xae,
  el(0x83, [1]), el(0x86, strB(codec)), el(0x23e383, uintB(frameNs)), ...(priv ? [el(0x63a2, strB(priv))] : []),
  el(0xe0, el(0xb0, uintB(w, 2)), el(0xba, uintB(h, 2))));
const audioTrack = (codec: string, ch: number, rate: number) => el(0xae, el(0x83, [2]), el(0x86, strB(codec)), el(0xe1, el(0xb5, f32(rate)), el(0x9f, [ch])));
const cluster = el(0x1f43b675, new Array(200).fill(9));
const readerOf = (b: Uint8Array): Reader => async (s, l) => b.slice(s, s + l);

describe('probeMedia on Matroska and WebM', () => {
  it('reads a ProRes MKV with PCM sound: codec by its profile, 23.976 fps, size and length', async () => {
    const tracks = el(0x1654ae6b, videoTrack('V_PRORES', 1920, 1080, 41_708_333, 'apch'), audioTrack('A_PCM/INT/LIT', 2, 48000));
    const b = Uint8Array.from([...header('matroska'), ...el(0x18538067, info, tracks, cluster)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.probe.container).toBe('mkv');
    expect(r.probe.seconds).toBe(90.5);
    expect(r.probe.video).toMatchObject({ codec: 'ProRes 422 HQ', width: 1920, height: 1080, fps: 23.976 });
    expect(r.probe.audio).toMatchObject({ codec: 'PCM', channels: 2, sampleRate: 48000 });
  });

  it('reads a WebM with VP9 and Opus', async () => {
    const tracks = el(0x1654ae6b, videoTrack('V_VP9', 1280, 720, 40_000_000), audioTrack('A_OPUS', 2, 48000));
    const b = Uint8Array.from([...header('webm'), ...el(0x18538067, info, tracks)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok && r.probe.container).toBe('webm');
    expect(r.ok && r.probe.video?.fps).toBe(25);
    expect(r.ok && r.probe.audio?.codec).toBe('Opus');
  });

  it('follows the SeekHead when the tracks sit past the first part it reads', async () => {
    const tracks = el(0x1654ae6b, videoTrack('V_MPEG4/ISO/AVC', 3840, 2160, 33_366_667));
    const big = el(0x1f43b675, new Array(5 * 1024 * 1024).fill(1)); // a Cluster longer than the 4 MB read first
    // SeekPosition is from the Segment's body; the SeekHead's own length is fixed, so measure it with a placeholder first.
    const seekHead = (pos: number) => el(0x114d9b74, el(0x4dbb, el(0x53ab, idBytes(0x1654ae6b)), el(0x53ac, uintB(pos))));
    const pos = seekHead(0).length + info.length + big.length;
    const body = [...seekHead(pos), ...info, ...big, ...tracks];
    const b = Uint8Array.from([...header('matroska'), ...el(0x18538067, body)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(true);
    expect(r.ok && r.probe.video).toMatchObject({ codec: 'H.264', width: 3840, height: 2160, fps: 29.97 });
  });

  it('hands an MXF to its own reader, which does not guess at a broken one', async () => {
    const b = Uint8Array.from([0x06, 0x0e, 0x2b, 0x34, ...new Array(60).fill(0)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toMatch(/MXF/);
  });

  it('says when there are no tracks', async () => {
    const b = Uint8Array.from([...header('matroska'), ...el(0x18538067, info, cluster)]);
    const r = await probeMedia(readerOf(b), b.length);
    expect(r.ok).toBe(false);
  });
});
