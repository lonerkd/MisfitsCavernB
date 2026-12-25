// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const list = vi.fn();
const saveVersion = vi.fn();
const logActivity = vi.fn();
vi.mock('@/lib/supabase/activity', () => ({ logActivity: (...a: unknown[]) => logActivity(...a) }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/studio', () => ({ studio: { updateScene: async (id: string) => ({ id }), setShootDayDate: async () => ({}) } }));
vi.mock('@/lib/studio/schedule-versions-api', () => ({
  createScheduleVersionsApi: () => ({ listVersions: (...a: unknown[]) => list(...a), saveVersion: (...a: unknown[]) => saveVersion(...a) }),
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

describe('ScheduleVersions restore', () => {
  it('says in the activity feed which version was restored', async () => {
    const snapshot = { scenes: [{ id: 's1', scene_number: 1, shoot_day: 2 }], days: [] };
    list.mockResolvedValueOnce([{ id: 'v1', label: 'Wrap week', snapshot, created_at: '2026-12-01T00:00:00Z' }]);
    saveVersion.mockResolvedValueOnce({ id: 'v2', label: 'Before', snapshot, created_at: '2026-12-02T00:00:00Z' });
    const live = { scenes: [{ id: 's1', scene_number: 1, shoot_day: 1 }], days: [] };
    render(<ScheduleVersions projectId="p1" live={live as never} canWrite upsertScene={() => {}} upsertDay={() => {}} onAnnounce={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Versions/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Restore “Wrap week”' }));
    await vi.waitFor(() => expect(logActivity).toHaveBeenCalledWith('restored the schedule version “Wrap week”', 'project', 'p1'));
  });
});
