import { describe, expect, it } from 'vitest';
import { linkRow, noteRow } from './library-rows';
import { classifyUrl } from './media-kind';

const P = '00000000-0000-4000-8000-000000000001';
const U = '00000000-0000-4000-8000-000000000002';

describe('linkRow', () => {
  it('link_row_matches_what_addlink_inserted', () => {
    const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const link = classifyUrl(url)!;
    expect(linkRow(P, U, { url, notes: '  why  ', board: ' Refs ' })).toEqual({
      project_id: P, kind: link.kind, title: link.title.slice(0, 200), external_url: link.url, notes: 'why', board: 'Refs', created_by: U,
    });
  });
  it('keeps a given title, cut to 200', () => {
    expect(linkRow(P, U, { url: 'https://example.com/a', title: 'x'.repeat(250) })!.title).toHaveLength(200);
  });
  it('is null for something that is not a web address', () => {
    expect(linkRow(P, U, { url: 'not a link' })).toBeNull();
  });
});

describe('noteRow', () => {
  it('note_title_is_the_first_line_cut_to_80', () => {
    const n = noteRow(P, U, { text: `  ${'word '.repeat(30)}\nsecond line` })!;
    expect(n.row.title).toHaveLength(80);
    expect(n.row.title).not.toContain('\n');
    expect(n.row.kind).toBe('note');
    expect(n.truncated).toBe(false);
  });
  it('note_text_over_5000_is_cut_and_flagged', () => {
    const n = noteRow(P, U, { text: 'a'.repeat(5001) })!;
    expect(n.row.notes).toHaveLength(5000);
    expect(n.truncated).toBe(true);
  });
  it('is null for an empty note', () => {
    expect(noteRow(P, U, { text: '   ' })).toBeNull();
  });
});
