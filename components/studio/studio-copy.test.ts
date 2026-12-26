import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// 3.89 copy audit, batch 3 (Studio casting, post and share): an error says what to do next, prose uses no em dash, and a
// failed read can be tried again (design-language.md, copy rules). Lines in comments and console logs are not read by a person.
const read = (f: string) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
const prose = (src: string) => src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && !l.includes('console.')).join('\n');
const FILES = ['AuditionDays.tsx', 'CastingBoard.tsx', 'pitch/PitchBoard.tsx', 'post/FinishingPath.tsx', 'post/FileCheck.tsx'];

describe('Studio casting, post and share: copy', () => {
  it('no fallback message stops at "Could not …" with nothing after it', () => {
    for (const f of FILES) expect(prose(read(f)).match(/'Could not [^'.]*\.?'/g) ?? [], f).toEqual([]);
  });
  it('prose uses no em dash', () => {
    for (const f of FILES) expect(prose(read(f)).split('\n').filter((l) => l.includes('—')), f).toEqual([]);
  });
  it('the casting board names what failed and the next step', () => {
    const c = read('CastingBoard.tsx');
    for (const m of ['Could not cast the role. Try again.', 'Could not schedule the audition. Try again.', 'No crew recruited yet. Recruit talent in the Crew tab, or post the role to Jobs.', 'Open, not yet cast']) expect(c).toContain(m);
    expect(read('AuditionDays.tsx')).toContain('Allow clipboard access in your browser, then try again.');
    expect(read('post/FileCheck.tsx')).toContain('Check that its link opens, then check it again.');
  });
  it('the pitch board offers Try again when it could not load, and the button reloads it', () => {
    const p = read('pitch/PitchBoard.tsx');
    expect(p).toContain("onClick={() => setAttempt((n) => n + 1)}>Try again</Button>");
    expect(p).toContain('}, [projectId, userId, attempt]);');
  });
});
