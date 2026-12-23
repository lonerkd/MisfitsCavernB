import { describe, it, expect } from 'vitest';
import { getDefaultTitlePage, withScriptTitle } from './titlepage';

describe('withScriptTitle', () => {
  it('uses the script title when the title page was never filled in', () => {
    expect(withScriptTitle(getDefaultTitlePage(), 'Night Shift at the Lantern').title).toBe('Night Shift at the Lantern');
  });
  it('keeps a title someone wrote, and an untitled script', () => {
    expect(withScriptTitle({ ...getDefaultTitlePage(), title: 'The Real Title' }, 'Night Shift').title).toBe('The Real Title');
    expect(withScriptTitle(getDefaultTitlePage(), '  ').title).toBe('Untitled Screenplay');
    expect(withScriptTitle(getDefaultTitlePage(), null).title).toBe('Untitled Screenplay');
  });

  it('an unfilled draft date is the day the script was last saved, not today', () => {
    const tp = withScriptTitle(getDefaultTitlePage(), 'Night Shift', '2026-03-04T12:00:00Z');
    expect(tp.draftDate).toBe('March 4, 2026');
    expect(withScriptTitle({ ...getDefaultTitlePage(), draftDate: 'Second draft' }, 'Night Shift', '2026-03-04T12:00:00Z').draftDate).toBe('Second draft');
    expect(withScriptTitle(getDefaultTitlePage(), 'Night Shift', 'not a date').draftDate).toBe(getDefaultTitlePage().draftDate);
  });
});
