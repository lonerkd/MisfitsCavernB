import { describe, expect, it } from 'vitest';
import type { FinishStep } from '@/lib/os/finish';
import { licenceLine, productionViewHref, soundSteps } from './sound-post';

const step = (key: string, state: FinishStep['state'], text?: string) => ({ key, label: key, state, blockers: text ? [{ code: 'x', text, place: null }] : [] }) as unknown as FinishStep;
const cue = (status: string) => ({ status, fee: null, tcIn: '', tcOut: '' }) as never;

describe('soundSteps', () => {
  it('keeps the sound and music steps, with their state and the first thing in the way', () => {
    const out = soundSteps([step('picture-lock', 'done'), step('sound-mix', 'needs', 'Approve the spotting list'), step('music', 'ready'), step('titles', 'waiting')]);
    expect(out.map((s) => s.key)).toEqual(['sound-mix', 'music']);
    expect(out[0]).toMatchObject({ text: 'Work left', blocker: 'Approve the spotting list' });
    expect(out[1]).toMatchObject({ text: 'Ready to tick', blocker: null });
  });
});

describe('licenceLine', () => {
  it('says nothing without cues and counts denied and open ones', () => {
    expect(licenceLine([])).toBeNull();
    expect(licenceLine([cue('denied'), cue('needed'), cue('cleared')])).toBe('3 cues · 1 denied · 1 without a licence');
    expect(licenceLine([cue('cleared')])).toBe('1 cue · every cue may be used');
  });
});

describe('productionViewHref', () => {
  it('opens a Production view of the project', () => {
    expect(productionViewHref('p 1', 'cues')).toBe('/studio?project=p%201&tab=production&view=cues');
  });
});
