import { describe, expect, it } from 'vitest';
import { stripPrivate } from './private-text';
import { screenplayHtml, screenplayParts, screenplayRtf } from './screenplay-files';
import { subtitleCues } from './subtitles';

const SCRIPT = `INT. A - DAY

He sits [[SECRET1]] down /* SECRET2 */ slowly.

MAYA
[[SECRET3]]
Hello [[SECRET4
SECRET5]] there /* SECRET6

SECRET7 */ friend.

She leaves.
/* SECRET8
SECRET9 */
`;

describe('private text never leaves in an export', () => {
  it('takes out notes and boneyard inside lines and across lines', () => {
    const out = stripPrivate(SCRIPT);
    expect(out).not.toContain('SECRET');
    expect(out).toContain('He sits down slowly.');
    expect(out).toContain('MAYA\nHello');
  });
  it('keeps what is never closed private: a boneyard to the end, a note to the end of its paragraph', () => {
    expect(stripPrivate('One. /* SECRET\n\nSECRET')).toBe('One.');
    expect(stripPrivate('One. [[SECRET\nSECRET\n\nTwo.')).toBe('One.\n\nTwo.');
  });
  it('leaves a script with none of it alone', () => {
    expect(stripPrivate('INT. A - DAY\n\nA [bracket] and a * star.\n  \n')).toBe('INT. A - DAY\n\nA [bracket] and a * star.\n  \n');
  });
  it('is applied to the Rich Text, web page and subtitle exports', () => {
    const title = { title: 'T' };
    for (const file of [screenplayRtf(SCRIPT, title), screenplayHtml(SCRIPT, title), JSON.stringify(subtitleCues(SCRIPT))]) expect(file).not.toContain('SECRET');
    expect(screenplayParts(SCRIPT).map((p) => p.type)).toContain('dialogue');
  });
});
