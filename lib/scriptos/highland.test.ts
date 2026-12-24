import { describe, expect, it } from 'vitest';
import { highlandText } from './highland';
import { zip } from './zip-fixture';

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
