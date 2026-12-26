// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PagedLinedScript, wrapMono } from './PagedLinedScript';

afterEach(cleanup);
const lines = [
  ...Array.from({ length: 40 }, (_, i) => ({ type: 'action', text: `Action ${i + 1}.` })),
  { type: 'character', text: 'MAYA' },
  { type: 'dialogue', text: 'x'.repeat(35 * 8) },
  { type: 'dialogue', text: 'And then the last line.' },
];

describe('PagedLinedScript', () => {
  it('breaks a take that crosses a page into two pieces, each saying it carries on', () => {
    render(<PagedLinedScript label="Lined script" lines={lines} takes={[{ id: 'T', take: '3', circle: true, scene_ids: ['s'], from_line: 38, to_line: lines.length }]} />);
    expect(screen.getAllByRole('region').length).toBe(2);
    expect(screen.getAllByLabelText(/Take 3 circled, carries on to the next page/).length).toBe(1);
    expect(screen.getAllByLabelText(/Take 3 circled, carries on from the page before/).length).toBe(1);
  });
  it('draws no bar for a take with no lined run', () => {
    render(<PagedLinedScript label="Lined script" lines={lines} takes={[{ id: 'T', take: '1', circle: false, scene_ids: ['s'] }]} />);
    expect(screen.queryByLabelText(/Take 1/)).toBeNull();
  });
  it('wraps on words and keeps an empty text as one empty line', () => {
    expect(wrapMono('aaa bbb ccc', 0.5)).toEqual(['aaa', 'bbb', 'ccc']);
    expect(wrapMono('', 3)).toEqual(['']);
    expect(wrapMono('abcdefgh', 0.5)).toEqual(['abcde', 'fgh']);
  });
});
