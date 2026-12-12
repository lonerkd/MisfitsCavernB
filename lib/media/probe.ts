// Reading a master file's own header: its picture codec, frame rate and size, its sound's codec, channels and sample rate. MP4 and
// MOV (the ISO base media file format) are what a delivery master usually is, and their header (`moov`) says all of this without
// reading the picture, so a file of many gigabytes is probed by reading a few kilobytes of it. A Matroska or WebM file is read by
// `matroska.ts` the same way. An MXF is named as one and reported as unreadable here, never guessed. Pure apart from the `read` it
// is handed: no fetch, no DOM, safe in tests.

import { probeMatroska } from './matroska';

export type Reader = (start: number, length: number) => Promise<Uint8Array>;

export interface VideoInfo { codec: string; fourcc: string; width: number; height: number; fps: number | null; seconds: number | null }
export interface AudioInfo { codec: string; fourcc: string; channels: number | null; sampleRate: number | null }
export interface Probe { container: 'mp4' | 'mov' | 'mkv' | 'webm'; seconds: number | null; video: VideoInfo | null; audio: AudioInfo | null }
export type ProbeResult = { ok: true; probe: Probe } | { ok: false; reason: string };

const MAX_MOOV = 64 * 1024 * 1024;

const VIDEO_CODECS: Record<string, string> = {
  avc1: 'H.264', avc3: 'H.264', hvc1: 'H.265 (HEVC)', hev1: 'H.265 (HEVC)', av01: 'AV1', vp09: 'VP9',
  apco: 'ProRes 422 Proxy', apcs: 'ProRes 422 LT', apcn: 'ProRes 422', apch: 'ProRes 422 HQ', ap4h: 'ProRes 4444', ap4x: 'ProRes 4444 XQ',
  AVdn: 'DNxHD / DNxHR', AVdh: 'DNxHR', mp4v: 'MPEG-4 Visual', jpeg: 'Motion JPEG',
};
const AUDIO_CODECS: Record<string, string> = {
  mp4a: 'AAC', 'ac-3': 'Dolby Digital (AC-3)', 'ec-3': 'Dolby Digital Plus', Opus: 'Opus', fLaC: 'FLAC', alac: 'Apple Lossless',
  lpcm: 'PCM', sowt: 'PCM (little-endian)', twos: 'PCM (big-endian)', in24: 'PCM 24-bit', in32: 'PCM 32-bit', fl32: 'PCM float', ipcm: 'PCM',
};
export const codecName = (fourcc: string, kind: 'video' | 'audio'): string => (kind === 'video' ? VIDEO_CODECS : AUDIO_CODECS)[fourcc] ?? fourcc.trim();

interface Box { type: string; start: number; end: number; body: number }

const u32 = (d: DataView, o: number) => d.getUint32(o);
const fourcc = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

/** The boxes laid end to end in b[from, to). A malformed size ends the walk instead of looping. */
function boxes(b: Uint8Array, from: number, to: number): Box[] {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: Box[] = [];
  let o = from;
  while (o + 8 <= to) {
    let size = u32(d, o);
    let head = 8;
    if (size === 1) { if (o + 16 > to) break; size = Number(d.getBigUint64(o + 8)); head = 16; }
    else if (size === 0) size = to - o;
    if (size < head || o + size > to) break;
    out.push({ type: fourcc(b, o + 4), start: o, end: o + size, body: o + head });
    o += size;
  }
  return out;
}
const child = (b: Uint8Array, p: Box, type: string, skip = 0): Box | undefined => boxes(b, p.body + skip, p.end).find((x) => x.type === type);

function parseTrak(b: Uint8Array, trak: Box): { kind: 'video' | 'audio' | null; info: Partial<VideoInfo & AudioInfo> & { fourcc?: string; seconds?: number | null } } {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const mdia = child(b, trak, 'mdia');
  if (!mdia) return { kind: null, info: {} };
  const hdlr = child(b, mdia, 'hdlr');
  const handler = hdlr ? fourcc(b, hdlr.body + 8) : '';
  const kind = handler === 'vide' ? 'video' : handler === 'soun' ? 'audio' : null;
  if (!kind) return { kind: null, info: {} };

  let timescale = 0; let duration = 0;
  const mdhd = child(b, mdia, 'mdhd');
  if (mdhd) {
    const v = b[mdhd.body];
    if (v === 1) { timescale = u32(d, mdhd.body + 20); duration = Number(d.getBigUint64(mdhd.body + 24)); }
    else { timescale = u32(d, mdhd.body + 12); duration = u32(d, mdhd.body + 16); }
  }
  const seconds = timescale > 0 && duration > 0 ? duration / timescale : null;

  const stbl = child(b, mdia, 'minf') && child(b, child(b, mdia, 'minf')!, 'stbl');
  const stsd = stbl ? child(b, stbl, 'stsd') : undefined;
  const entry = stsd ? boxes(b, stsd.body + 8, stsd.end)[0] : undefined;
  const info: Partial<VideoInfo & AudioInfo> & { seconds?: number | null } = { seconds };
  if (entry) {
    info.fourcc = entry.type;
    if (kind === 'video') {
      info.width = d.getUint16(entry.body + 24);
      info.height = d.getUint16(entry.body + 26);
      const stts = stbl ? child(b, stbl, 'stts') : undefined;
      if (stts && timescale > 0) {
        const n = u32(d, stts.body + 4);
        let samples = 0; let ticks = 0;
        for (let i = 0; i < n && stts.body + 8 + i * 8 + 8 <= stts.end; i++) { const c = u32(d, stts.body + 8 + i * 8); samples += c; ticks += c * u32(d, stts.body + 12 + i * 8); }
        info.fps = ticks > 0 ? Math.round((samples * timescale / ticks) * 1000) / 1000 : null;
      }
    } else {
      info.channels = d.getUint16(entry.body + 16);
      info.sampleRate = d.getUint16(entry.body + 24);
    }
  }
  return { kind, info };
}

/** Read the header of an MP4, MOV, MKV or WebM file of `size` bytes through `read`. */
export async function probeMedia(read: Reader, size: number): Promise<ProbeResult> {
  if (size < 16) return { ok: false, reason: 'The file is too small to be a video.' };
  const magic = await read(0, 4);
  if (magic[0] === 0x1a && magic[1] === 0x45 && magic[2] === 0xdf && magic[3] === 0xa3) return probeMatroska(read, size);
  // SMPTE's universal label prefix, which every MXF file opens with.
  if (magic[0] === 0x06 && magic[1] === 0x0e && magic[2] === 0x2b && magic[3] === 0x34) {
    return { ok: false, reason: 'This is an MXF file, which cannot be read here yet. Check its codec, frame rate and sound in your editing app.' };
  }
  let o = 0; let sawFtyp = false; let brand = '';
  while (o + 8 <= size) {
    const head = await read(o, 16);
    if (head.length < 8) break;
    const d = new DataView(head.buffer, head.byteOffset, head.byteLength);
    let len = u32(d, 0);
    const type = fourcc(head, 4);
    if (len === 1 && head.length >= 16) len = Number(d.getBigUint64(8));
    else if (len === 0) len = size - o;
    if (len < 8) break;
    if (!sawFtyp) {
      if (type !== 'ftyp' && type !== 'moov' && type !== 'mdat' && type !== 'wide' && type !== 'free') return { ok: false, reason: 'Not an MP4, MOV, MKV or WebM file; only those can be read here.' };
      if (type === 'ftyp') { sawFtyp = true; brand = head.length >= 12 ? fourcc(head, 8) : ''; }
    }
    if (type === 'moov') {
      if (len > MAX_MOOV) return { ok: false, reason: 'The file’s header is too large to read here.' };
      const moov = await read(o, len);
      if (moov.length < len) return { ok: false, reason: 'The file’s header could not be read in full.' };
      return fromMoov(moov, brand);
    }
    o += len;
  }
  return { ok: false, reason: 'No header was found in the file (it may be incomplete or not an MP4 / MOV).' };
}

function fromMoov(moov: Uint8Array, brand: string): ProbeResult {
  const top = boxes(moov, 0, moov.length)[0];
  if (!top) return { ok: false, reason: 'The header could not be read.' };
  const d = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
  let seconds: number | null = null;
  const mvhd = child(moov, top, 'mvhd');
  if (mvhd) {
    const v = moov[mvhd.body];
    const ts = v === 1 ? u32(d, mvhd.body + 20) : u32(d, mvhd.body + 12);
    const du = v === 1 ? Number(d.getBigUint64(mvhd.body + 24)) : u32(d, mvhd.body + 16);
    seconds = ts > 0 && du > 0 ? du / ts : null;
  }
  let video: VideoInfo | null = null; let audio: AudioInfo | null = null;
  for (const trak of boxes(moov, top.body, top.end).filter((x) => x.type === 'trak')) {
    const { kind, info } = parseTrak(moov, trak);
    if (kind === 'video' && !video && info.fourcc) {
      video = { fourcc: info.fourcc, codec: codecName(info.fourcc, 'video'), width: info.width ?? 0, height: info.height ?? 0, fps: info.fps ?? null, seconds: info.seconds ?? null };
    } else if (kind === 'audio' && !audio && info.fourcc) {
      audio = { fourcc: info.fourcc, codec: codecName(info.fourcc, 'audio'), channels: info.channels ?? null, sampleRate: info.sampleRate ?? null };
    }
  }
  if (!video && !audio) return { ok: false, reason: 'The header lists no picture or sound.' };
  return { ok: true, probe: { container: brand === 'qt  ' ? 'mov' : 'mp4', seconds, video, audio } };
}
