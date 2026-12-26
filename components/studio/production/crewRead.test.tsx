// @vitest-environment jsdom
// A crew that could not be read is an error with Retry, never "no crew".
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ getProjectCrew: vi.fn(), toast: vi.fn(), notify: vi.fn(), sockets: [] as string[] }));
// Nothing here may reach a network: a real socket that answers after its test ends fails the whole run as an uncaught error.
vi.hoisted(() => { globalThis.WebSocket = class { constructor(url: string) { h.sockets.push(url); } send() {} close() {} } as unknown as typeof WebSocket; });
vi.mock('@/lib/supabase/crew-management', () => ({ getProjectCrew: h.getProjectCrew, setCrewCraft: vi.fn() }));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', title: 'Film' }, userId: 'u0', isOwner: true, shots: { rows: [] } }) }));
vi.mock('./useSettingsList', () => ({ useSettingsList: () => ({ items: [], shown: [], save: vi.fn(), remove: vi.fn(), canWrite: true, readOnlyReason: null }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => vi.fn(async () => true) }));
vi.mock('@/lib/supabase/notifications', () => ({ notify: h.notify }));
vi.mock('@/lib/crafts/crafts', () => ({ loadCrafts: async () => [] }));
vi.mock('@/lib/breakdown', () => ({ breakdown: { listCategories: async () => [], listElements: async () => [], listTags: async () => [] } }));
vi.mock('@/lib/supabase/productionRecords', () => ({ listRecords: async () => [] }));
vi.mock('./RecordLinks', () => ({ useRecordTargets: () => ({ scenes: [{ id: 's1', scene_number: '1' }], sceneById: new Map() }), useLinkTargets: () => ({ people: [], personById: new Map(), vendors: [], vendorById: new Map() }) }));
vi.mock('@/lib/studio/editor-package', () => ({ editorPackage: () => ({ scenes: [{ id: 's1', label: '1', shots: [] }], attention: [], ready: true, cards: [] }) }));
vi.mock('@/lib/hooks/usePresence', () => ({ useOnlinePresence: () => new Set<string>() }));
vi.mock('@/lib/roles/capabilities', () => ({ loadCrewRights: async () => ({ extraCrafts: {}, overrides: {} }) }));
vi.mock('@/lib/brief', () => ({ useCanShape: () => false }));
vi.mock('@/lib/availability', () => ({ describeRange: () => '', localToday: () => '2026-12-22', upcoming: () => [], useProjectAvailability: () => [] }));
vi.mock('@/components/brief/BriefHints', () => ({ BriefHints: () => null }));
vi.mock('@/components/progress/LockedTool', () => ({ useProgressContext: () => null }));
vi.mock('./LinkedRecords', () => ({ LinkedRecords: () => null, useLinkedRecordCounts: () => ({ byId: new Map(), failed: false }) }));
vi.mock('./GrantRequestBar', () => ({ GrantRequestBar: () => null }));
vi.mock('../CreditRequests', () => ({ CreditRequests: () => null }));
vi.mock('../CrewBoards', () => ({ CrewMemberCard: ({ member }: { member: { name: string } }) => <div>{member.name}</div>, RecruitModal: () => null }));
vi.mock('../CrewRights', () => ({ CrewRights: () => null }));
vi.mock('../ToolHeader', () => ({ ToolHeader: ({ stats }: { stats?: unknown[] }) => <div data-testid="header">{stats ? 'counted' : 'uncounted'}</div> }));

import { useProjectCrew } from './useProjectCrew';
import { CommsView } from './CommsView';
import { CrewView } from './CrewView';
import { ChangeImpactPanel } from './ChangeImpactPanel';

const BO = { id: 'm1', user_id: 'u1', username: 'Bo', role: 'lead', status: 'confirmed' };
const refused = { message: 'fetch failed' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  h.getProjectCrew.mockResolvedValue([BO]);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); expect(h.sockets).toEqual([]); });

describe('useProjectCrew', () => {
  it('is unknown and failed after a refused read, and known after a retry', async () => {
    h.getProjectCrew.mockRejectedValueOnce(refused);
    const { result } = renderHook(() => useProjectCrew('p1'));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.known).toBe(false);
    result.current.reload();
    await waitFor(() => expect(result.current.known).toBe(true));
    expect(result.current.failed).toBe(false);
    expect(result.current.rows).toEqual([BO]);
  });

  it('never shows one project’s crew as another’s', async () => {
    const { result, rerender } = renderHook(({ id }) => useProjectCrew(id), { initialProps: { id: 'p1' } });
    await waitFor(() => expect(result.current.known).toBe(true));
    h.getProjectCrew.mockRejectedValue(refused);
    rerender({ id: 'p2' });
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.rows).toEqual([]);
  });
});

describe('CrewView with an unread crew', () => {
  it.each(['loading', 'failed'] as const)('shows no empty state or count while %s', (pending) => {
    render(<CrewView crew={[]} pending={pending} onChanged={() => {}} />);
    expect(screen.queryByText('No crew yet')).toBeNull();
    expect(screen.getByTestId('header').textContent).toBe('uncounted');
  });

  it('says "No crew yet" only for a crew that was read and is empty', () => {
    render(<CrewView crew={[]} onChanged={() => {}} />);
    expect(screen.getByText('No crew yet')).toBeTruthy();
  });
});

describe('CommsView', () => {
  it('says the crew could not be read, and Retry clears it', async () => {
    h.getProjectCrew.mockRejectedValueOnce(refused);
    render(<CommsView />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not read the project’s crew');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    await waitFor(() => expect(document.querySelector('datalist option')?.getAttribute('value')).toBe('Bo'));
  });
});

describe('ChangeImpactPanel', () => {
  it('toasts a failed read and draws no impact', async () => {
    h.getProjectCrew.mockRejectedValue(refused);
    render(<ChangeImpactPanel note={{ id: 'n1', scene: '1', title: 'Rain', notes: '' }} onSent={async () => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Who does this touch/ }));
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith('Could not work out who this touches. Try again.', 'error'));
    expect(screen.queryByRole('region')).toBeNull();
  });
});
