import { describe, it, expect } from 'vitest';
import { parseScript } from './parser';
import { readingFormat } from './reading-format';
import { exportChoicesFor } from './export';

const TREATMENT = `# The Arrival

Mara steps off the ferry into fog. Nobody meets her.

# The Letter

At the inn she finds a letter under the door.

"You should not have come."

THE HARBOUR

Dawn. She walks the pier alone.
`;

describe('a treatment reads its headings as scenes', () => {
  const lines = parseScript(TREATMENT, readingFormat('treatment')).lines;
  const slugs = lines.filter((l) => l.type === 'slug');

  it('# headings and short caps lines are scenes', () => {
    expect(slugs.map((l) => l.text.replace(/^#+\s*/, ''))).toEqual(['The Arrival', 'The Letter', 'THE HARBOUR']);
  });

  it('prose stays action and a quoted line is suggested dialogue', () => {
    expect(lines.find((l) => l.text.startsWith('Mara steps'))?.type).toBe('action');
    expect(lines.find((l) => l.text.startsWith('"You should'))?.type).toBe('dialogue');
  });

  it('a screenplay still reads # as an outline section, not a scene', () => {
    const play = parseScript('# ACT ONE\n\nINT. INN - NIGHT\n\nMara waits.\n', readingFormat('screenplay')).lines;
    expect(play.find((l) => l.text.startsWith('# ACT'))?.type).toBe('section');
    expect(play.filter((l) => l.type === 'slug')).toHaveLength(1);
  });

  it('exports as a document, not as a Final Draft screenplay', () => {
    expect(exportChoicesFor('treatment')).toEqual(['pdf', 'txt', 'fountain']);
  });
});
