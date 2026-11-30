// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const list = vi.fn();
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/studio', () => ({ studio: {} }));
vi.mock('@/lib/studio/schedule-versions-api', () => ({
  createScheduleVersionsApi: () => ({ listVersions: (...a: unknown[]) => list(...a) }),
  autoVersionLabel: (l: string) => l,
  VERSION_LABEL_MAX: 80,
}));
const toast = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
import { ScheduleVersions } from './ScheduleVersions';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('ScheduleVersions when the list cannot be read', () => {
  it('says so and offers a retry, never "No versions yet"', async () => {
    list.mockRejectedValueOnce(new Error('Could not load the versions')).mockResolvedValueOnce([]);
    render(<ScheduleVersions projectId="p1" live={{ scenes: [], days: [] } as never} canWrite upsertScene={() => {}} upsertDay={() => {}} onAnnounce={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Versions/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load the versions');
    expect(screen.queryByText(/No versions yet/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/No versions yet/)).toBeTruthy();
  });
});
