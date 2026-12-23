import { describe, expect, it } from 'vitest';
import { checkTemplate, emptyLine, MAX_TEMPLATE_LINES, type TemplateDraft } from './template-check';

const line = (name: string, amount = '', category = '') => ({ category, name, amount, above_the_line: false });
const draft = (over: Partial<TemplateDraft> = {}): TemplateDraft => ({ name: ' Shorts ', description: ' One   day ', lines: [line('Cast', '1,200.509', 'Cast'), emptyLine()], ...over });
const error = (d: TemplateDraft, others: string[] = []) => { const r = checkTemplate(d, others); return r.ok ? '' : r.error; };

describe('checkTemplate', () => {
  it('tidies words, reads amounts to the cent and drops rows never filled in', () => {
    expect(checkTemplate(draft())).toEqual({ ok: true, value: { name: 'Shorts', description: 'One day', lines: [{ category: 'Cast', name: 'Cast', amount: 1200.51, above_the_line: false }] } });
  });
  it('says what is wrong in words', () => {
    expect(error(draft({ name: '  ' }))).toMatch(/name/);
    expect(error(draft({ name: 'x'.repeat(41) }))).toMatch(/40/);
    expect(error(draft(), ['SHORTS'])).toMatch(/already a template/);
    expect(error(draft({ description: 'x'.repeat(201) }))).toMatch(/200/);
    expect(error(draft({ lines: [line('', '5')] }))).toBe('Line 1 needs a name.');
    expect(error(draft({ lines: [line('A', '-1')] }))).toMatch(/zero or more/);
    expect(error(draft({ lines: [line('A', 'ten')] }))).toMatch(/number/);
    expect(error(draft({ lines: [emptyLine()] }))).toMatch(/at least one/);
    expect(error(draft({ lines: Array.from({ length: MAX_TEMPLATE_LINES + 1 }, () => line('A')) }))).toMatch(/at most 60/);
  });
});
