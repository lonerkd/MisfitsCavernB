import { describe, expect, it } from 'vitest';
import { scriptPickerLabel } from './script-picker';

const s = (id: string, title: string, branch_of: string | null = null) => ({ id, title, updated_at: null, format: null, branch_of });

describe('scriptPickerLabel', () => {
  it('names a branch by its source, and leaves other scripts alone', () => {
    const all = [s('a', 'Rooftops'), s('b', 'Rooftops (branch 1)', 'a'), s('c', 'Orphan branch', 'gone')];
    expect(scriptPickerLabel(all[0], all)).toBe('Rooftops');
    expect(scriptPickerLabel(all[1], all)).toBe('Rooftops (branch 1) · branch of “Rooftops”');
    expect(scriptPickerLabel(all[2], all)).toBe('Orphan branch');
  });
});
