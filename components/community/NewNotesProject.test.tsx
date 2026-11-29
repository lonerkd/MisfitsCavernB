// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { requestedNewFormat } from '@/lib/formats/requested';
import { NewNotesProject } from './NewNotesProject';

afterEach(cleanup);

describe('the new notes project shortcut', () => {
  it('links to the create form asking for the Notes format', () => {
    render(<NewNotesProject />);
    const href = screen.getByRole('link', { name: 'New notes project' }).getAttribute('href')!;
    expect(href.startsWith('/projects?')).toBe(true);
    expect(requestedNewFormat(href.slice(href.indexOf('?')))).toBe('Notes');
  });
  it('ignores anything else asked for in the address', () => {
    expect(requestedNewFormat('')).toBeNull();
    expect(requestedNewFormat('?new=Nonsense')).toBeNull();
  });
});
