// Highland import (wishlist 4.9). A .highland file is, by its maker's own description
// (quoteunquoteapps.com/highland-2/highland-format), a Zip of a TextBundle: a folder holding `text.fountain` (or
// `text.markdown` / `text.txt`), the plain text of the document as it stands, beside `info.json` and `assets/`. The script
// is that text file; everything else (binned items, highlighting, sprints, revisions) is Highland's own and is not read.
// The Zip is read here, with the browser's own DecompressionStream for deflated entries: no Zip library.

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

interface ZipEntry { name: string; method: number; compressed: number; size: number; offset: number }

function entriesOf(buf: Uint8Array): ZipEntry[] {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // The end-of-central-directory record sits in the last 22 bytes plus a comment of up to 64 KB.
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === EOCD) { end = i; break; }
  }
  if (end < 0) throw new Error('not a Highland file (no Zip directory)');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const names = new TextDecoder();
  const out: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (at + 46 > buf.length || view.getUint32(at, true) !== CENTRAL) throw new Error('the Zip directory is damaged');
    const method = view.getUint16(at + 10, true);
    const compressed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLen = view.getUint16(at + 28, true);
    const extraLen = view.getUint16(at + 30, true);
    const commentLen = view.getUint16(at + 32, true);
    const offset = view.getUint32(at + 42, true);
    out.push({ name: names.decode(buf.subarray(at + 46, at + 46 + nameLen)), method, compressed, size, offset });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function bytesOf(buf: Uint8Array, e: ZipEntry): Promise<Uint8Array> {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (view.getUint32(e.offset, true) !== LOCAL) throw new Error('the Zip entry is damaged');
  const start = e.offset + 30 + view.getUint16(e.offset + 26, true) + view.getUint16(e.offset + 28, true);
  const raw = buf.subarray(start, start + e.compressed);
  if (e.method === 0) return raw;
  if (e.method !== 8) throw new Error(`the script is packed in a way this reader does not know (method ${e.method})`);
  const stream = new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const TEXT_FILE = /(^|\/)text\.(fountain|markdown|md|txt)$/i;
const RANK: Record<string, number> = { fountain: 0, markdown: 1, md: 1, txt: 2 };

/** The script inside a .highland file, as Fountain text. Throws with a reason a person can read. */
export async function highlandText(buf: Uint8Array): Promise<string> {
  const candidates = entriesOf(buf)
    .filter((e) => TEXT_FILE.test(e.name) && !/(^|\/)(__MACOSX|assets)\//.test(e.name))
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length
      || RANK[a.name.split('.').pop()!.toLowerCase()] - RANK[b.name.split('.').pop()!.toLowerCase()]);
  if (!candidates.length) throw new Error('there is no script text inside it');
  const text = new TextDecoder('utf-8').decode(await bytesOf(buf, candidates[0]));
  return text.replace(/^﻿/, '');
}
