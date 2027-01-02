import { describe, it, expect } from 'vitest';
import { screenplayEpub, crc32 } from './epub';
import { entriesOf, bytesOf } from './zip';

const SCRIPT = `Title: Night Bus\nAuthor: Sam\n\nINT. BUS - NIGHT\n\nShe sits. *Italic* and **bold** and _under_.\n\nMARA\n(quiet)\nAre we there <yet> & done?\n\n[[private note]]\n\nCUT TO:\n`;
const title = { title: 'Night Bus', author: 'Sam' };

describe('screenplayEpub', () => {
  const bytes = screenplayEpub(SCRIPT, title, new Date('2027-01-02T00:00:00Z'));
  const entries = entriesOf(bytes, 'epub');
  const text = async (n: string) => new TextDecoder().decode(await bytesOf(bytes, entries.find((e) => e.name === n)!));

  it('is a valid container: mimetype first and stored, then the package files', () => {
    expect(entries.map((e) => e.name)).toEqual(['mimetype', 'META-INF/container.xml', 'OEBPS/content.opf', 'OEBPS/nav.xhtml', 'OEBPS/script.xhtml', 'OEBPS/style.css']);
    expect(entries[0].method).toBe(0);
    expect(new TextDecoder().decode(bytes.slice(30, 30 + 8))).toBe('mimetype');
    expect(new TextDecoder().decode(bytes.slice(38, 38 + 20))).toBe('application/epub+zip');
  });
  it('checksums every file', async () => {
    for (const e of entries) {
      const data = await bytesOf(bytes, e);
      expect(data.length).toBe(e.size);
      expect(crc32(data)).toBe(new DataView(bytes.buffer, bytes.byteOffset + e.offset + 14, 4).getUint32(0, true));
    }
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('keeps headings, dialogue and emphasis, escapes markup and leaves private text out', async () => {
    const x = await text('OEBPS/script.xhtml');
    expect(x).toContain('<h2>INT. BUS - NIGHT</h2>');
    expect(x).toContain('<p class="character">MARA</p>');
    expect(x).toContain('<p class="parenthetical">(quiet)</p>');
    expect(x).toContain('Are we there &lt;yet&gt; &amp; done?');
    expect(x).toContain('<em>Italic</em>');
    expect(x).toContain('<strong>bold</strong>');
    expect(x).toContain('<u>under</u>');
    expect(x).not.toContain('private note');
    expect(x).toContain('<p class="transition">CUT TO:</p>');
  });
  it('names the book, its author and a table of contents', async () => {
    const opf = await text('OEBPS/content.opf');
    expect(opf).toContain('<dc:title>Night Bus</dc:title>');
    expect(opf).toContain('<dc:creator>Sam</dc:creator>');
    expect(opf).toContain('properties="nav"');
    expect(opf).toContain('2027-01-02T00:00:00Z');
    expect(await text('OEBPS/nav.xhtml')).toContain('epub:type="toc"');
  });
});
