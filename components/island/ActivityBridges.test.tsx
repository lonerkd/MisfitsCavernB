// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { clearSharedBrainReads } from '@/lib/brain/assemble';

const nav = vi.hoisted(() => ({ path: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.path }));
vi.mock('@/lib/brain/assemble', () => ({ clearSharedBrainReads: vi.fn() }));

const calls: string[] = [];
vi.mock('@/lib/island/useSyncActivity', () => ({ useSyncActivity: () => { calls.push('sync'); } }));
vi.mock('@/lib/island/useCallActivity', () => ({ useCallActivity: () => { calls.push('call'); } }));
vi.mock('@/lib/island/useMusicActivity', () => ({ useMusicActivity: () => { calls.push('music'); } }));
import { ActivityBridges } from './ActivityBridges';

describe('ActivityBridges', () => {
  it('forgets the brain\'s shared reads when the page changes, so a save shows on the next page', () => {
    const clear = vi.mocked(clearSharedBrainReads);
    clear.mockClear();
    nav.path = '/studio';
    const { rerender } = render(<ActivityBridges />);
    expect(clear).not.toHaveBeenCalled();
    nav.path = '/';
    rerender(<ActivityBridges />);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('watches the queue, the call and the music, and draws nothing itself', () => {
    calls.length = 0;
    const { container } = render(<ActivityBridges />);
    expect(container.innerHTML).toBe('');
    expect(calls).toEqual(['sync', 'call', 'music']);
  });
});
