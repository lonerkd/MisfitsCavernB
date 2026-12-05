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
});
