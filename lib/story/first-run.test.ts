import { describe, it, expect } from 'vitest';
import { offerStoryFirstRun, firstRunKey } from './first-run';

const base = { projectId: 'p1', projectType: 'Feature', isOwner: true, scriptText: '  \n', interviewLoaded: true, answered: false, prefsLoaded: true, dismissed: [] as string[] };

describe('offerStoryFirstRun', () => {
  it('offers on a film project with an empty script', () => {
    expect(offerStoryFirstRun(base)).toBe(true);
    expect(offerStoryFirstRun({ ...base, projectType: 'Short Film' })).toBe(true);
  });
  it.each(['Music', 'Album', 'Book', 'Novel', 'Video Game'])('offers on a %s project too, with its own questions (3.80)', (projectType) => {
    expect(offerStoryFirstRun({ ...base, projectType })).toBe(true);
  });
  it.each([
    ['no project', { projectId: null }],
    ['another kind of project', { projectType: 'Podcast' }],
    ['a music video', { projectType: 'Music Video' }],
    ['notes', { projectType: 'Notes' }],
    ['not the owner', { isOwner: false }],
    ['a script with text', { scriptText: 'INT. ROOM - DAY' }],
    ['an unread interview', { interviewLoaded: false }],
    ['a started interview', { answered: true }],
    ['unread preferences', { prefsLoaded: false }],
    ['skipped', { dismissed: [firstRunKey('p1')] }],
  ])('does not offer: %s', (_name, change) => {
    expect(offerStoryFirstRun({ ...base, ...change })).toBe(false);
  });
  it('keeps the dismissal within the 80 characters an account preference allows', () => {
    expect(firstRunKey('00000000-0000-0000-0000-000000000000').length).toBeLessThanOrEqual(80);
  });
});
