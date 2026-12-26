import { describe, expect, it } from 'vitest';
import { pageHeaderText, getDefaultTitlePage } from './titlepage';

describe('pageHeaderText', () => {
  const tp = { header: '{title} — {author} — {date}', title: 'Rooftops', author: 'Ana', draftDate: 'December 25, 2026' };
  it('has no header unless one was written, so no existing export changes', () => {
    expect(getDefaultTitlePage().header).toBe('');
    expect(pageHeaderText({ ...tp, header: '' })).toBe('');
    expect(pageHeaderText({ ...tp, header: '   ' })).toBe('');
  });
  it('fills in the title, author and draft date from the title page', () => {
    expect(pageHeaderText(tp)).toBe('Rooftops — Ana — December 25, 2026');
    expect(pageHeaderText({ ...tp, header: 'DRAFT — {TITLE}' })).toBe('DRAFT — Rooftops');
  });
  it('falls back to the script title, and drops a field that is empty without leaving gaps', () => {
    expect(pageHeaderText({ ...tp, title: '', author: '', header: '{title}  {author}' }, 'Fallback')).toBe('Fallback');
  });
});
