// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const setViewAsRole = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
const loadCrewRights = vi.hoisted(() => vi.fn());
vi.mock('@/lib/os/viewAs', async (orig) => ({ ...(await orig<object>()), setViewAsRole, useViewAs: () => 'crew', useViewAsRole: () => ({ craft: null, tier: 'contributor' }) }));
vi.mock('@/components/crafts/CraftPicker', () => ({ CraftPicker: () => null }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/roles/capabilities', () => ({ useRoleSentence: () => '', loadCrewRights }));
vi.mock('@/lib/supabase/crew-management', () => ({
  getProjectCrew: async () => [
    { id: 'c1', project_id: 'p1', user_id: 'u1', role: 'lead', craft: 'Producer', status: 'confirmed', joined_at: '', username: 'jordan' },
    { id: 'c2', project_id: 'p1', user_id: 'u2', role: 'contributor', craft: 'Gaffer', status: 'pending', joined_at: '', username: 'pending_person' },
  ],
}));

import { ViewAsSwitch } from './ViewAs';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('View as a named crew member', () => {
  it('lists only the confirmed crew and previews the chosen person with their own rights', async () => {
    loadCrewRights.mockResolvedValue({ extraCrafts: { u1: ['Editor'] }, overrides: { u1: { 'budget.read': false } } });
    render(<ViewAsSwitch projectId="p1" />);
    const picker = await screen.findByLabelText('Preview as a crew member');
    expect(screen.queryByText(/pending_person/)).toBeNull();
    fireEvent.change(picker, { target: { value: 'u1' } });
    await waitFor(() => expect(setViewAsRole).toHaveBeenCalledWith('p1', {
      craft: 'Producer', tier: 'lead',
      person: { userId: 'u1', name: '@jordan', crafts: ['Editor'], overrides: { 'budget.read': false } },
    }));
  });

  it('says so and keeps the preview when their rights cannot be read', async () => {
    loadCrewRights.mockRejectedValue(new Error('no'));
    render(<ViewAsSwitch projectId="p1" />);
    fireEvent.change(await screen.findByLabelText('Preview as a crew member'), { target: { value: 'u1' } });
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Could not read their rights/), 'error'));
    expect(setViewAsRole).not.toHaveBeenCalled();
  });
});
