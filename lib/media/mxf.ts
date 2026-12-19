// Reading an MXF file's own header: the same facts `probe.ts` reads from an MP4 or MOV (picture codec, frame rate and size, sound
// codec, channels and sample rate, length), from the descriptors in the header partition's metadata (SMPTE ST 377-1). Every MXF
// opens with its header partition pack, which says how many bytes of header metadata follow; the picture and sound descriptors
// are local sets in that metadata, with fixed two-byte tags for the fields read here. So a master of many gigabytes is probed by
// reading the first few hundred kilobytes. Nothing is guessed: a field that is missing reads as null, and a file whose header
// carries no descriptor (an open, incomplete header) is reported as unreadable. Pure apart from the `read` it is handed.

import type { AudioInfo, Probe, ProbeResult, Reader, VideoInfo } from './probe';

/** The first read: the partition pack and, in every file seen, the whole header metadata. */
const HEAD_BYTES = 512 * 1024;
/** The most header metadata read; past this the file is not read here. */
const MAX_HEADER = 16 * 1024 * 1024;

const UL_PREFIX = [0x06, 0x0e, 0x2b, 0x34];
const isUL = (b: Uint8Array, o: number) => UL_PREFIX.every((x, i) => b[o + i] === x);

/** A partition pack: 06 0e 2b 34 02 05 01 01 0d 01 02 01 01, then 02 (header), 03 (body) or 04 (footer). The primer pack (05)
 *  and the random index pack (11) share the first thirteen bytes, so the fourteenth decides. */
const isPartition = (b: Uint8Array, o: number) =>
  isUL(b, o) && b[o + 4] === 0x02 && b[o + 5] === 0x05 && b[o + 6] === 0x01 && b[o + 7] === 0x01 &&
  b[o + 8] === 0x0d && b[o + 9] === 0x01 && b[o + 10] === 0x02 && b[o + 11] === 0x01 && b[o + 12] === 0x01 &&
  b[o + 13] >= 0x02 && b[o + 13] <= 0x04;

/** A structural metadata set (06 0e 2b 34 02 53 01 01 0d 01 01 01 01 01 xx 00): its type byte, or null. */
const setType = (b: Uint8Array, o: number): number | null =>
  isUL(b, o) && b[o + 4] === 0x02 && b[o + 5] === 0x53 && b[o + 8] === 0x0d && b[o + 9] === 0x01 && b[o + 10] === 0x01 &&
  b[o + 11] === 0x01 && b[o + 12] === 0x01 && b[o + 13] === 0x01 ? b[o + 14] : null;

const PICTURE_SETS = new Set([0x27, 0x28, 0x29, 0x51]); // generic picture, CDCI, RGBA, MPEG-2 video
const SOUND_SETS = new Map([[0x42, null], [0x47, 'PCM (AES3)'], [0x48, 'PCM']]); // generic sound, AES3, broadcast wave

/** A BER length at `o`: its own size and the value, or null when it runs past the buffer or is too large to mean anything here. */
function ber(b: Uint8Array, o: number): { len: number; value: number } | null {
  if (o >= b.length) return null;
  const first = b[o];
  if (first < 0x80) return { len: 1, value: first };
  const n = first & 0x7f;
  if (n === 0 || n > 8 || o + 1 + n > b.length) return null;
  let v = 0;
  for (let i = 0; i < n; i++) v = v * 256 + b[o + 1 + i];
  return v > Number.MAX_SAFE_INTEGER ? null : { len: 1 + n, value: v };
}

interface Klv { key: number; value: number; end: number }
function klv(b: Uint8Array, o: number): Klv | null {
  if (o + 17 > b.length) return null;
  const l = ber(b, o + 16);
  if (!l) return null;
  return { key: o, value: o + 16 + l.len, end: o + 16 + l.len + l.value };
}

/** The local set's items: two-byte tag, two-byte length, value. */
function items(b: Uint8Array, from: number, to: number): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = from;
  while (o + 4 <= to) {
    const tag = d.getUint16(o); const len = d.getUint16(o + 2);
    if (o + 4 + len > to) break;
    out.set(tag, [o + 4, len]);
    o += 4 + len;
  }
  return out;
}

/** The picture codec an essence coding label names. */
export function mxfPictureCodec(b: Uint8Array, o: number): string {
  if (!isUL(b, o) || b[o + 8] !== 0x04 || b[o + 9] !== 0x01 || b[o + 10] !== 0x02) return 'Unknown codec';
  if (b[o + 11] === 0x01) return 'Uncompressed';
  if (b[o + 11] !== 0x02) return 'Unknown codec';
  const [c12, c13, c14] = [b[o + 12], b[o + 13], b[o + 14]];
  if (c12 === 0x03 && c13 === 0x06) return ({ 1: 'ProRes 422 Proxy', 2: 'ProRes 422 LT', 3: 'ProRes 422', 4: 'ProRes 422 HQ', 5: 'ProRes 4444', 6: 'ProRes 4444 XQ' } as Record<number, string>)[c14] ?? 'ProRes';
  if (c12 === 0x71) return 'DNxHD / DNxHR';
  if (c12 === 0x03 && c13 === 0x01) return 'JPEG 2000';
  if (c12 === 0x01 && c13 === 0x31) return 'H.264';
  if (c12 === 0x01 && c13 === 0x32) return 'H.265 (HEVC)';
  if (c12 === 0x01 && c13 >= 0x01 && c13 <= 0x04) return 'MPEG-2';
  return 'Unknown codec';
}

/** Read an MXF file of `size` bytes through `read`. */
export async function probeMxf(read: Reader, size: number): Promise<ProbeResult> {
  const unreadable = (why: string): ProbeResult => ({ ok: false, reason: `${why} Check its codec, frame rate and sound in your editing app.` });
  let head = await read(0, Math.min(size, HEAD_BYTES));
  if (!isPartition(head, 0) || head[13] !== 0x02) return unreadable('This MXF file does not open with a header partition, so it cannot be read here.');
  const pack = klv(head, 0);
  // The pack's fixed fields run to the header byte count at +32..+40; a pack shorter than that is not a partition pack.
  if (!pack || pack.end > head.length || pack.end - pack.value < 40) return unreadable('The MXF file’s header could not be read.');
  const d0 = new DataView(head.buffer, head.byteOffset, head.byteLength);
  const headerBytes = Number(d0.getBigUint64(pack.value + 32));
  // Fill may sit between the pack and the metadata; read the pack, a margin for it, and the metadata it counts.
  const want = Math.min(size, pack.end + headerBytes + 64 * 1024);
  if (want - pack.end > MAX_HEADER) return unreadable('The MXF file’s header is too large to read here.');
  if (want > head.length) head = await read(0, want);

  const d = new DataView(head.buffer, head.byteOffset, head.byteLength);
  let video: VideoInfo | null = null; let audio: AudioInfo | null = null; let seconds: number | null = null;
  const rational = (at: [number, number] | undefined): number | null => {
    if (!at || at[1] < 8) return null;
    const num = d.getInt32(at[0]); const den = d.getInt32(at[0] + 4);
    return num > 0 && den > 0 ? Math.round((num / den) * 1000) / 1000 : null;
  };
  const u32 = (at: [number, number] | undefined): number | null => (at && at[1] >= 4 ? d.getUint32(at[0]) : null);

  for (let o = pack.end; o < head.length;) {
    const k = klv(head, o);
    if (!k || k.end > head.length) break;
    if (!isUL(head, o)) break;
    if (isPartition(head, o)) break; // the next partition: the header metadata is over
    const type = setType(head, o);
    if (type !== null && (PICTURE_SETS.has(type) || SOUND_SETS.has(type))) {
      const f = items(head, k.value, k.end);
      const rate = rational(f.get(0x3001));
      const at = f.get(0x3002);
      const duration = at && at[1] >= 8 ? Number(d.getBigUint64(at[0])) : null;
      if (PICTURE_SETS.has(type) && !video) {
        const w = u32(f.get(0x3203)); let h = u32(f.get(0x3202));
        const layout = f.get(0x320c);
        if (h && layout && head[layout[0]] === 1) h *= 2; // separate fields: the stored height is one field's
        const coding = f.get(0x3201);
        const codec = type === 0x51 ? 'MPEG-2' : coding && coding[1] >= 16 ? mxfPictureCodec(head, coding[0]) : 'Unknown codec';
        video = { codec, fourcc: '', width: w ?? 0, height: h ?? 0, fps: rate, seconds: rate && duration ? Math.round((duration / rate) * 1000) / 1000 : null };
        if (video.seconds) seconds = video.seconds;
      } else if (SOUND_SETS.has(type) && !audio) {
        const sampleRate = rational(f.get(0x3d03));
        audio = { codec: SOUND_SETS.get(type) ?? 'Sound (codec not named)', fourcc: '', channels: u32(f.get(0x3d07)), sampleRate: sampleRate ? Math.round(sampleRate) : null };
        if (seconds === null && rate && duration) seconds = Math.round((duration / rate) * 1000) / 1000;
      }
    }
    o = k.end;
  }
  if (!video && !audio) return unreadable('This MXF file’s header names no picture or sound, so it cannot be read here.');
  const probe: Probe = { container: 'mxf', seconds, video, audio };
  return { ok: true, probe };
}
