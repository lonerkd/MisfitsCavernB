// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const keepProjectNow = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/lib/offline/keep', async (orig) => ({ ...(await orig<typeof import('@/lib/offline/keep')>()), keepProjectNow }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));

import { KeepOffline, summarize } from './KeepOffline';
import { KEPT_EVENT, keptKey } from '@/lib/offline/keep';

afterEach(cleanup);
beforeEach(() => { localStorage.clear(); keepProjectNow.mockReset(); toast.mockReset(); });

describe('Keep offline', () => {
  it('keeps the project, says what it kept, and then shows it is kept', async () => {
    const record = { savedAt: new Date().toISOString(), scripts: 3, pages: 7, pagesFailed: 0, filesFailed: 0, day: true };
    keepProjectNow.mockImplementation(async () => {
      localStorage.setItem(keptKey('p1', 'u1'), JSON.stringify(record));
      window.dispatchEvent(new Event(KEPT_EVENT));
      return record;
    });
    render(<KeepOffline projectId="p1" userId="u1" />);
    fireEvent.click(screen.getByRole('button', { name: /Keep offline/ }));
    expect(await screen.findByRole('button', { name: /Kept offline · just now/ })).toBeTruthy();
    expect(toast).toHaveBeenCalledWith('Kept on this device: 3 scripts, the shoot day, 7 pages.', 'success');
  });

  it('says so when it fails', async () => {
    keepProjectNow.mockRejectedValue(new Error('denied'));
    render(<KeepOffline projectId="p1" userId="u1" />);
    fireEvent.click(screen.getByRole('button', { name: /Keep offline/ }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Could not keep this project offline: denied', 'error'));
  });

  it('names pages it could not keep', () => {
    expect(summarize({ savedAt: '', scripts: 1, pages: 4, pagesFailed: 1, filesFailed: 2, day: false }))
      .toBe('Kept on this device: 1 script, 4 pages. 1 page could not be kept; they open offline once visited. 2 files of the app could not be stored; keep it again before going offline.');
  });
});
