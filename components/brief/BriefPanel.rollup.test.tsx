// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BriefPanel } from './BriefPanel';
import { EMPTY_CONTEXT, type BriefQuestion } from '@/lib/brief';

afterEach(cleanup);

const q = (o: Partial<BriefQuestion> & Pick<BriefQuestion, 'key' | 'phase' | 'kind'>): BriefQuestion => ({
  label: o.key, hint: '', options: [], unit: null, min_value: null, max_value: null, ask_when: {}, position: 0, ...o,
});
const questions = [
  q({ key: 'genre', phase: 'development', kind: 'many', label: 'Genre', options: [{ id: 'drama', label: 'Drama' }] }),
  q({ key: 'music', phase: 'post-production', kind: 'one', label: 'Music', options: [{ id: 'score', label: 'Score' }] }),
];
const brief = { loading: false, error: null, questions, answers: { genre: ['drama'] }, moves: [], context: {}, script: null, answer: async () => {} } as never;

describe('BriefPanel — the rollup', () => {
  it('summarises what is known and sends each missing answer to its tool', () => {
    render(<BriefPanel brief={brief} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit />);
    const roll = screen.getByTestId('brief-rollup');
    expect(roll.textContent).toContain('Genre: Drama');
    const link = screen.getAllByRole('link', { name: /Post/ })[0] as HTMLAnchorElement;
    expect(link.getAttribute('href')).toContain('post');
    expect(roll.textContent).toContain('Music: not answered');
  });

  it('keeps the guided pass as carve mode', () => {
    render(<BriefPanel brief={brief} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit />);
    expect(screen.queryByRole('tablist', { name: 'Brief by phase' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Answer them all now' }));
    expect(screen.getByRole('tablist', { name: 'Brief by phase' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the summary' }));
    expect(screen.getByTestId('brief-rollup')).toBeTruthy();
  });

  it('offers no carve mode to someone who cannot edit', () => {
    render(<BriefPanel brief={brief} projectTitle="T" format="Feature" phase="development" canEdit={false} />);
    expect(screen.queryByRole('button', { name: 'Answer them all now' })).toBeNull();
  });

  it('shows a craft-named question only to that craft (the role lens); the owner sees it', () => {
    const lensed = { ...(brief as object), questions: [...questions, q({ key: 'grade', phase: 'post-production', kind: 'one', label: 'Grade', options: [{ id: 'a', label: 'A' }], ask_when: { roles: ['Colorist'] } })] } as never;
    const { rerender } = render(<BriefPanel brief={lensed} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit lens="Gaffer" />);
    expect(screen.getByTestId('brief-rollup').textContent).not.toContain('Grade');
    rerender(<BriefPanel brief={lensed} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit lens="Colorist" />);
    expect(screen.getByTestId('brief-rollup').textContent).toContain('Grade');
    rerender(<BriefPanel brief={lensed} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit />);
    expect(screen.getByTestId('brief-rollup').textContent).toContain('Grade');
  });

  it('hides a question until the project numbers meet its condition', () => {
    const gated = { ...(brief as object), questions: [...questions, q({ key: 'cast_size', phase: 'development', kind: 'one', label: 'Casting call', options: [{ id: 'a', label: 'A' }], ask_when: { facts: { characters: { min: 4 } } } })], context: { ...EMPTY_CONTEXT, characters: 2 } } as never;
    const { rerender } = render(<BriefPanel brief={gated} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit />);
    expect(screen.getByTestId('brief-rollup').textContent).not.toContain('Casting call');
    rerender(<BriefPanel brief={{ ...(gated as object), context: { ...EMPTY_CONTEXT, characters: 5 } } as never} projectId="p1" projectTitle="T" format="Feature" phase="development" canEdit />);
    expect(screen.getByTestId('brief-rollup').textContent).toContain('Casting call');
  });
});
