import { describe, expect, it } from 'vitest';
import { screenplayHtml, screenplayParts, screenplayRtf } from './screenplay-files';

const SCRIPT = `INT. CAFÉ - DAY #4#

Maya reads a **very** old <letter> {sealed}.

[[ a note nobody should see ]]

MAYA
(quietly)
It's _mine_.

> THE END <
`;

describe('screenplay as RTF and HTML', () => {
  it('prints the lines without markers, notes or scene numbers', () => {
    const parts = screenplayParts(SCRIPT);
    const text = parts.map((p) => p.segments.map((s) => s.text).join(''));
    expect(text).toContain('INT. CAFÉ - DAY');
    expect(text).toContain('THE END');
    expect(text.join('\n')).not.toMatch(/nobody|\*\*|#4#/);
    expect(parts.map((p) => p.type)).toEqual(expect.arrayContaining(['slug', 'action', 'character', 'parenthetical', 'dialogue', 'centered']));
  });

  it('writes RTF that is ASCII, escapes braces and keeps emphasis', () => {
    const rtf = screenplayRtf(SCRIPT, { title: 'The Letter', author: 'Sam' });
    expect(rtf.startsWith('{\\rtf1')).toBe(true);
    expect(/^[\n\x20-\x7e]*$/.test(rtf)).toBe(true);
    expect(rtf).toContain('CAF\\u201?');
    expect(rtf).toContain('\\{sealed\\}');
    expect(rtf).toContain('{\\b very}');
    expect(rtf).toContain('{\\ul mine}');
    expect(rtf).toContain('THE LETTER');
  });

  it('writes an HTML page that cannot run anything from the script', () => {
    const html = screenplayHtml(SCRIPT, { title: '<script>x</script>' });
    expect(html).toContain('&lt;letter&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('<strong>very</strong>');
    expect(html).toContain('class="centered"');
  });
});
