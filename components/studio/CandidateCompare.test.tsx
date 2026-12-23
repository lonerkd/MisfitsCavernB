// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CandidateCompare } from './CandidateCompare';
import type { CastingCandidate } from '@/lib/supabase/casting';

afterEach(cleanup);

const cand = (id: string, name: string, extra: Partial<CastingCandidate> = {}) =>
  ({ id, name, status: 'shortlisted', reel_url: null, note: null, ...extra }) as unknown as CastingCandidate;

describe('CandidateCompare', () => {
  it('puts each picked candidate in a column with their photos, reel and note', () => {
    const onClose = vi.fn();
    render(
      <CandidateCompare
        character="MAYA"
        candidates={[
          cand('a', 'Ana', { reel_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', note: 'Strong callback' }),
          cand('b', 'Bea', { reel_url: 'https://example.com/reel', status: 'callback' }),
        ]}
        photos={{ a: [{ media_id: 'm1', url: 'https://img/1.jpg', title: 'Headshot' } as never] }}
        onClose={onClose}
      />,
    );
    const cols = screen.getAllByTestId('compare-column');
    expect(cols).toHaveLength(2);
    expect(screen.getByRole('img', { name: 'Headshot' })).toBeTruthy();
    expect(screen.getByTitle('Reel: Ana').getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(screen.getByRole('link', { name: /Watch reel/ }).getAttribute('href')).toBe('https://example.com/reel');
    expect(screen.getByText('Strong callback')).toBeTruthy();
    expect(screen.getByText('Callback')).toBeTruthy();
    expect(screen.getByText('No photos yet.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close compare' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('plays each candidate\'s self-tapes in their column: a stored video natively, a Vimeo link embedded, other links as a link', () => {
    const tape = (media_id: string, kind: 'video' | 'link', url: string | null, title = 'take') => ({ candidate_id: 'a', media_id, title, kind, url });
    const { container } = render(
      <CandidateCompare
        character="MAYA"
        candidates={[cand('a', 'Ana'), cand('b', 'Bea')]}
        photos={{}}
        tapes={{ a: [tape('t1', 'video', 'https://signed/v.mp4', 'one'), tape('t2', 'link', 'https://vimeo.com/987654', 'two'), tape('t3', 'link', 'https://example.com/x', 'three')] }}
        onClose={() => {}}
      />,
    );
    expect(container.querySelector('video')?.getAttribute('src')).toBe('https://signed/v.mp4');
    expect(screen.getByTitle('Self-tape: two (Ana)').getAttribute('src')).toBe('https://player.vimeo.com/video/987654');
    expect(screen.getByRole('link', { name: /Tape: three/ }).getAttribute('href')).toBe('https://example.com/x');
    expect(screen.getAllByTestId('compare-tape')).toHaveLength(3);
  });
});
