// A screenplay as an ePub 3 book: a reflowing file for e-readers and phones. Same parsed lines as the RTF and web-page exports
// (screenplayParts), written as one XHTML chapter inside a zip made here (stored, not compressed: no dependency).
import { screenplayParts, type ScreenplayTitle } from './screenplay-files';
import type { EmphasisSegment } from './emphasis';
import type { LineType } from './types';

const enc = new TextEncoder();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip with every file stored (method 0), in the order given. */
export function storedZip(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint32(14, crc, true); local.setUint32(18, f.data.length, true); local.setUint32(22, f.data.length, true); local.setUint16(26, name.length, true);
    const head = new Uint8Array(local.buffer);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
    cd.setUint32(16, crc, true); cd.setUint32(20, f.data.length, true); cd.setUint32(24, f.data.length, true); cd.setUint16(28, name.length, true); cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);
    parts.push(head, name, f.data);
    offset += head.length + name.length + f.data.length;
  }
  const cdSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

function runs(segments: EmphasisSegment[]): string {
  return segments.map((s) => {
    let t = esc(s.text);
    if (s.underline) t = `<u>${t}</u>`;
    if (s.italic) t = `<em>${t}</em>`;
    if (s.bold) t = `<strong>${t}</strong>`;
    return t;
  }).join('');
}

const CSS = `body{font-family:"Courier New",Courier,monospace;line-height:1.3}p{margin:0;white-space:pre-wrap}h1{text-align:center;font-size:1.4em}h2{font-size:1em;margin:1.2em 0 .4em;text-transform:uppercase}.title{text-align:center;margin:2em 0}.character,.dual{margin:1em 0 0 30%}.dialogue{margin:0 10% 0 15%}.parenthetical{margin:0 20% 0 22%}.transition{text-align:right;margin:1em 0}.centered{text-align:center}.action{margin:1em 0}.lyric{margin:0 10% 0 15%;font-style:italic}.sp{height:1em}`;

/** The book, as the bytes of an .epub file. */
export function screenplayEpub(content: string, title: ScreenplayTitle, now: Date = new Date()): Uint8Array {
  const id = `urn:cavern:${crc32(enc.encode(title.title + content)).toString(16)}`;
  const body = screenplayParts(content).map((p) => {
    if (p.type === 'pagebreak') return '<hr/>';
    if (p.type === 'empty') return '<div class="sp"></div>';
    const cls = p.type as LineType;
    return cls === 'slug' ? `<h2>${runs(p.segments)}</h2>` : `<p class="${cls}">${runs(p.segments)}</p>`;
  });
  const byline = title.author ? `<p class="title">${esc(title.credit || 'Written by')}<br/>${esc(title.author)}</p>` : '';
  const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><meta charset="utf-8"/><title>${esc(title.title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
<h1>${esc(title.title)}</h1>${byline}${title.draftDate ? `<p class="title">${esc(title.draftDate)}</p>` : ''}
${body.join('\n')}
</body>
</html>
`;
  const nav = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><meta charset="utf-8"/><title>Contents</title></head>
<body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol><li><a href="script.xhtml">${esc(title.title)}</a></li></ol></nav></body>
</html>
`;
  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="uid">${id}</dc:identifier>
<dc:title>${esc(title.title)}</dc:title>
<dc:language>en</dc:language>${title.author ? `\n<dc:creator>${esc(title.author)}</dc:creator>` : ''}
<meta property="dcterms:modified">${now.toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="script" href="script.xhtml" media-type="application/xhtml+xml"/>
<item id="css" href="style.css" media-type="text/css"/>
</manifest>
<spine><itemref idref="script"/></spine>
</package>
`;
  const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>
`;
  return storedZip([
    { name: 'mimetype', data: enc.encode('application/epub+zip') },
    { name: 'META-INF/container.xml', data: enc.encode(container) },
    { name: 'OEBPS/content.opf', data: enc.encode(opf) },
    { name: 'OEBPS/nav.xhtml', data: enc.encode(nav) },
    { name: 'OEBPS/script.xhtml', data: enc.encode(xhtml) },
    { name: 'OEBPS/style.css', data: enc.encode(CSS) },
  ]);
}
