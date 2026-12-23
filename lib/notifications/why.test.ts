import { describe, expect, it } from 'vitest';
import { whyThis } from './why';

describe('whyThis', () => {
  it('names the switch that controls a switched kind', () => {
    expect(whyThis('application')).toContain('"Jobs" switch');
    expect(whyThis('reply')).toContain('"Replies" switch');
    expect(whyThis('product')).toContain('"Product news" switch');
  });
  it('names the kind\'s own switch, and that quiet hours hold its push', () => {
    const s = whyThis('permit');
    expect(s).toContain('permit is still open');
    expect(s).toContain('"Permit still open" switch');
    expect(s).toContain('hold its push');
  });
  it('says why an always-on kind has no switch', () => {
    expect(whyThis('crew')).toContain('wait on your answer');
    expect(whyThis('call_sheet')).toContain('where and when you are working');
  });
  it('knows the context kinds, which quiet hours may hold', () => {
    for (const type of ['call_sheet_stale', 'cut_notes', 'budget_changed', 'milestone_near']) {
      expect(whyThis(type)).not.toContain('This is a "');
      expect(whyThis(type)).toContain('hold its push');
    }
  });

  it('says a call sheet is never held', () => expect(whyThis('call_sheet')).toContain('never hold'));
  it('invents no reason for a kind it does not know', () => expect(whyThis('mystery')).toMatch(/^This is a "mystery" notification\. No switch/));
});
