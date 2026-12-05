import { describe, expect, it } from 'vitest';
import { highlandText } from './highland';

// A minimal Zip writer for the tests: stored or deflated entries, a central directory, the end record.
async function zip(files: { name: string; text: string; deflate?: boolean }[]): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const plain = enc.encode(f.text);
    const data = f.deflate
      ? new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
      : plain;
    const method = f.deflate ? 8 : 0;
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(8, method, true);
    lv.setUint32(18, data.length, true); lv.setUint32(22, plain.length, true); lv.setUint16(26, name.length, true);
    local.set(name, 30); local.set(data, 30 + name.length);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, method, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, plain.length, true); cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true); central.set(name, 46);
    locals.push(local); centrals.push(central); offset += local.length;
  }
  const dirSize = centrals.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, dirSize, true); ev.setUint32(16, offset, true);
  const all = [...locals, ...centrals, end];
  const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of all) { out.set(a, at); at += a.length; }
  return out;
}

const SCRIPT = 'Title: Harbour\n\nEXT. HARBOUR - NIGHT\n\nMAYA\nNot again.\n';

describe('Highland import', () => {
  it('reads text.fountain from inside the bundle folder, deflated', async () => {
    const file = await zip([
      { name: 'Harbour.textbundle/info.json', text: '{"version":2}' },
      { name: 'Harbour.textbundle/assets/still.txt', text: 'not the script' },
      { name: 'Harbour.textbundle/text.fountain', text: SCRIPT, deflate: true },
    ]);
    expect(await highlandText(file)).toBe(SCRIPT);
  });

  it('takes the Fountain text over a markdown one, drops a byte-order mark, and keeps accents', async () => {
    const file = await zip([
      { name: 'text.markdown', text: 'old' },
      { name: 'text.fountain', text: '﻿INT. CAFÉ - DAY\n' },
    ]);
    expect(await highlandText(file)).toBe('INT. CAFÉ - DAY\n');
  });

  it('says what is wrong with a file that is not one', async () => {
    await expect(highlandText(new TextEncoder().encode('INT. ROOM - DAY'))).rejects.toThrow(/not a Highland file/);
    await expect(highlandText(await zip([{ name: 'info.json', text: '{}' }]))).rejects.toThrow(/no script text/);
  });
});
