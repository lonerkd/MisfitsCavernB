// Reading a Matroska (MKV) or WebM file's own header: the same facts `probe.ts` reads from an MP4 or MOV (picture codec, frame
// rate and size, sound codec, channels and sample rate, length), from the EBML elements that carry them (Segment › Info and
// Segment › Tracks). Tracks come before the first Cluster in every file a muxer writes, so a few megabytes at the start are
// enough; where they are not, the SeekHead says where they are and only that part is read. Nothing is guessed: an element that is
// missing reads as null. Pure apart from the `read` it is handed.

import type { AudioInfo, Probe, ProbeResult, Reader, VideoInfo } from './probe';

const ID = {
  EBML: 0x1a45dfa3, DocType: 0x4282, Segment: 0x18538067, SeekHead: 0x114d9b74, Seek: 0x4dbb, SeekID: 0x53ab, SeekPosition: 0x53ac,
  Info: 0x1549a966, TimecodeScale: 0x2ad7b1, Duration: 0x4489, Tracks: 0x1654ae6b, TrackEntry: 0xae, TrackType: 0x83, CodecID: 0x86,
  CodecPrivate: 0x63a2, DefaultDuration: 0x23e383, Video: 0xe0, PixelWidth: 0xb0, PixelHeight: 0xba, Audio: 0xe1,
  SamplingFrequency: 0xb5, Channels: 0x9f, Cluster: 0x1f43b675,
} as const;

/** How much of the start of the file is read first; Tracks sit well inside it in every file a muxer writes. */
const HEAD_BYTES = 4 * 1024 * 1024;
const MAX_ELEMENT = 16 * 1024 * 1024;

/** Matroska CodecIDs, by the name people call them. A ProRes track's own profile is in its CodecPrivate, read separately. */
const CODECS: Record<string, string> = {
  'V_MPEG4/ISO/AVC': 'H.264', 'V_MPEGH/ISO/HEVC': 'H.265 (HEVC)', V_AV1: 'AV1', V_VP9: 'VP9', V_VP8: 'VP8', V_PRORES: 'ProRes',
  'V_MPEG4/ISO/SP': 'MPEG-4 Visual', 'V_MPEG4/ISO/ASP': 'MPEG-4 Visual', V_MJPEG: 'Motion JPEG', V_FFV1: 'FFV1', V_UNCOMPRESSED: 'Uncompressed',
  A_AAC: 'AAC', A_AC3: 'Dolby Digital (AC-3)', A_EAC3: 'Dolby Digital Plus', A_OPUS: 'Opus', A_VORBIS: 'Vorbis', A_FLAC: 'FLAC',
  'A_PCM/INT/LIT': 'PCM', 'A_PCM/INT/BIG': 'PCM (big-endian)', 'A_PCM/FLOAT/IEEE': 'PCM float', A_MPEG_L3: 'MP3', A_DTS: 'DTS', A_TRUEHD: 'Dolby TrueHD',
};
const PRORES: Record<string, string> = {
  apco: 'ProRes 422 Proxy', apcs: 'ProRes 422 LT', apcn: 'ProRes 422', apch: 'ProRes 422 HQ', ap4h: 'ProRes 4444', ap4x: 'ProRes 4444 XQ',
};
export const matroskaCodec = (id: string): string => CODECS[id] ?? (id.startsWith('A_AAC') ? 'AAC' : id);

interface El { id: number; start: number; body: number; end: number; unknownSize: boolean }

/** A variable-length integer at `o`: its length in bytes and its value, with the length marker kept (an ID) or taken off (a size). */
function vint(b: Uint8Array, o: number, keepMarker: boolean): { len: number; value: number; allOnes: boolean } | null {
  if (o >= b.length) return null;
  const first = b[o];
  let len = 1;
  while (len <= 8 && !(first & (0x80 >> (len - 1)))) len++;
  if (len > 8 || o + len > b.length) return null;
  let value = keepMarker ? first : first & (0xff >> len);
  let allOnes = value === (0xff >> len);
  for (let i = 1; i < len; i++) { value = value * 256 + b[o + i]; if (b[o + i] !== 0xff) allOnes = false; }
  return { len, value, allOnes: !keepMarker && allOnes };
}

/** The elements laid end to end in b[from, to). An element of unknown size runs to `to`. A malformed one ends the walk. */
function elements(b: Uint8Array, from: number, to: number): El[] {
  const out: El[] = [];
  let o = from;
  while (o < to) {
    const id = vint(b, o, true);
    if (!id || id.len > 4) break;
    const size = vint(b, o + id.len, false);
    if (!size) break;
    const body = o + id.len + size.len;
    const end = size.allOnes ? to : body + size.value;
    out.push({ id: id.value, start: o, body, end: Math.min(end, to), unknownSize: size.allOnes });
    if (size.allOnes || end > to) break;
    o = end;
  }
  return out;
}

const uint = (b: Uint8Array, e: El): number => { let v = 0; for (let i = e.body; i < e.end; i++) v = v * 256 + b[i]; return v; };
const str = (b: Uint8Array, e: El): string => String.fromCharCode(...b.subarray(e.body, e.end)).replace(/\0+$/, '');
function float(b: Uint8Array, e: El): number | null {
  const d = new DataView(b.buffer, b.byteOffset + e.body, e.end - e.body);
  if (e.end - e.body === 4) return d.getFloat32(0);
  if (e.end - e.body === 8) return d.getFloat64(0);
  return null;
}
const find = (b: Uint8Array, p: El, id: number): El | undefined => elements(b, p.body, p.end).find((x) => x.id === id);

function parseTracks(b: Uint8Array, tracks: El): { video: VideoInfo | null; audio: AudioInfo | null } {
  let video: VideoInfo | null = null; let audio: AudioInfo | null = null;
  for (const entry of elements(b, tracks.body, tracks.end).filter((x) => x.id === ID.TrackEntry)) {
    const type = find(b, entry, ID.TrackType);
    const codecEl = find(b, entry, ID.CodecID);
    if (!type || !codecEl) continue;
    const codecId = str(b, codecEl);
    const kind = uint(b, type);
    if (kind === 1 && !video) {
      const v = find(b, entry, ID.Video);
      const w = v && find(b, v, ID.PixelWidth); const h = v && find(b, v, ID.PixelHeight);
      const dd = find(b, entry, ID.DefaultDuration);
      const ns = dd ? uint(b, dd) : 0;
      let codec = matroskaCodec(codecId);
      if (codecId === 'V_PRORES') {
        const priv = find(b, entry, ID.CodecPrivate);
        const cc = priv && priv.end - priv.body >= 4 ? str(b, { ...priv, end: priv.body + 4 }) : '';
        codec = PRORES[cc] ?? codec;
      }
      video = { codec, fourcc: codecId, width: w ? uint(b, w) : 0, height: h ? uint(b, h) : 0, fps: ns > 0 ? Math.round((1e9 / ns) * 1000) / 1000 : null, seconds: null };
    } else if (kind === 2 && !audio) {
      const a = find(b, entry, ID.Audio);
      const f = a && find(b, a, ID.SamplingFrequency); const c = a && find(b, a, ID.Channels);
      const rate = f ? float(b, f) : null;
      // Matroska's defaults when the element is left out: 8 kHz and one channel. Left out here means not stated, so null.
      audio = { codec: matroskaCodec(codecId), fourcc: codecId, channels: c ? uint(b, c) : null, sampleRate: rate ? Math.round(rate) : null };
    }
  }
  return { video, audio };
}

/** Read the header of a Matroska or WebM file of `size` bytes through `read`. */
export async function probeMatroska(read: Reader, size: number): Promise<ProbeResult> {
  const head = await read(0, Math.min(size, HEAD_BYTES));
  const top = elements(head, 0, head.length);
  const ebml = top[0];
  if (!ebml || ebml.id !== ID.EBML) return { ok: false, reason: 'Not a Matroska or WebM file.' };
  const doc = find(head, ebml, ID.DocType);
  const docType = doc ? str(head, doc) : 'matroska';
  const segment = top.find((x) => x.id === ID.Segment);
  if (!segment) return { ok: false, reason: 'The file’s header could not be found.' };

  const children = elements(head, segment.body, segment.end);
  let info = children.find((x) => x.id === ID.Info);
  let tracks = children.find((x) => x.id === ID.Tracks);
  let infoBuf = head; let tracksBuf = head;
  // Not in the first part (a file that put its Cluster first): the SeekHead names where each one starts, from the Segment's body.
  const seekHead = children.find((x) => x.id === ID.SeekHead);
  const seekTo = async (want: number): Promise<{ buf: Uint8Array; el: El } | null> => {
    if (!seekHead) return null;
    for (const seek of elements(head, seekHead.body, seekHead.end).filter((x) => x.id === ID.Seek)) {
      const idEl = find(head, seek, ID.SeekID); const posEl = find(head, seek, ID.SeekPosition);
      if (!idEl || !posEl || uint(head, idEl) !== want) continue;
      const at = segment.body + uint(head, posEl);
      if (at >= size) return null;
      const probeHead = await read(at, Math.min(16, size - at));
      const idV = vint(probeHead, 0, true);
      const sz = idV ? vint(probeHead, idV.len, false) : null;
      if (!idV || !sz || idV.value !== want || sz.allOnes) return null;
      const full = idV.len + sz.len + sz.value;
      if (full > MAX_ELEMENT || at + full > size) return null;
      const buf = await read(at, full);
      return { buf, el: elements(buf, 0, buf.length)[0] };
    }
    return null;
  };
  if (!tracks) { const got = await seekTo(ID.Tracks); if (got) { tracks = got.el; tracksBuf = got.buf; } }
  if (!info) { const got = await seekTo(ID.Info); if (got) { info = got.el; infoBuf = got.buf; } }
  if (!tracks) return { ok: false, reason: 'The file’s track list was not found near its start.' };

  let seconds: number | null = null;
  if (info) {
    const scale = find(infoBuf, info, ID.TimecodeScale);
    const dur = find(infoBuf, info, ID.Duration);
    const d = dur ? float(infoBuf, dur) : null;
    seconds = d && d > 0 ? Math.round(((d * (scale ? uint(infoBuf, scale) : 1_000_000)) / 1e9) * 1000) / 1000 : null;
  }
  const { video, audio } = parseTracks(tracksBuf, tracks);
  if (!video && !audio) return { ok: false, reason: 'The header lists no picture or sound.' };
  const probe: Probe = { container: docType === 'webm' ? 'webm' : 'mkv', seconds, video: video ? { ...video, seconds } : null, audio };
  return { ok: true, probe };
}
