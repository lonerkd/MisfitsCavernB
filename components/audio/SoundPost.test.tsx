// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { listRecords } from '@/lib/supabase/productionRecords';
import { SoundPost } from './SoundPost';

vi.mock('@/lib/supabase/productionRecords', () => ({ listRecords: vi.fn(async () => []) }));
vi.mock('@/components/progress/LockedTool', () => ({ useProgressContext: () => ({ signals: { project_type: 'film', finish: [] } }) }));

afterEach(cleanup);

describe('SoundPost', () => {
  it('links to the Production views that hold the sound work', () => {
    render(<SoundPost projectId="p1" />);
    expect(screen.getByRole('link', { name: 'Sound reports' }).getAttribute('href')).toBe('/studio?project=p1&tab=production&view=sound');
    expect(screen.getByRole('link', { name: 'Spotting' }).getAttribute('href')).toContain('view=spotting');
    expect(screen.getByRole('link', { name: 'Cue sheet' }).getAttribute('href')).toContain('view=cues');
  });
  it('says how many cues are denied or without a licence', async () => {
    vi.mocked(listRecords).mockResolvedValueOnce([{ id: 'a', status: 'denied', fee: null, tcIn: '', tcOut: '' }, { id: 'b', status: 'needed', fee: null, tcIn: '', tcOut: '' }] as never);
    render(<SoundPost projectId="p1" />);
    expect(await screen.findByText('2 cues · 1 denied · 1 without a licence')).toBeTruthy();
  });
  it('says so, with a retry, when the cue sheet cannot be read', async () => {
    vi.mocked(listRecords).mockRejectedValueOnce(new Error('x'));
    render(<SoundPost projectId="p1" />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not read the cue sheet');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});
