// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const crafts = vi.hoisted(() => ({ add: vi.fn() }));
const undo = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('@/lib/os/undo', () => ({ pushUndo: undo.push, undoOrigin: () => ({ scope: 'studio' }), UndoRefused: class extends Error {} }));
vi.mock('@/lib/roles/capabilities', () => ({
  loadCapabilityCatalog: () => Promise.resolve({ defs: [], templates: new Map() }),
  addCrewCraft: crafts.add, removeCrewCraft: vi.fn(), setCapabilityOverride: vi.fn(), capabilitySource: () => null, groupByArea: () => [],
}));
vi.mock('@/components/crafts/CraftPicker', () => ({ CraftPicker: () => null }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
import { CrewRights } from './CrewRights';

afterEach(cleanup);

const show = (status: string) => render(<CrewRights projectId="p" userId="u" name="Jordan" tier="contributor" primaryCraft="Editor" extraCrafts={[]} overrides={{}} currentUserId="o" onChanged={() => {}} status={status} />);

describe('a crew card says whether the person holds the rights it lists', () => {
  it('confirmed: what they can do', () => {
    show('confirmed');
    expect(screen.getByText('What Jordan can do')).toBeTruthy();
    expect(screen.queryByText(/none of this/)).toBeNull();
  });
  it('pending: what they will be able to do, and that they cannot yet', () => {
    show('pending');
    expect(screen.getByText('What Jordan will be able to do')).toBeTruthy();
    expect(screen.getByText(/have not accepted/)).toBeTruthy();
  });
  it('declined: they hold none of it', () => {
    show('declined');
    expect(screen.getByText(/declined the invitation/)).toBeTruthy();
  });
});

describe('removing an extra craft (BACKLOG 3.60)', () => {
  it('can be taken back', async () => {
    const onChanged = vi.fn();
    render(<CrewRights projectId="p" userId="u" name="Jordan" tier="contributor" primaryCraft="Editor" extraCrafts={['Gaffer']} overrides={{}} currentUserId="o" onChanged={onChanged} status="confirmed" />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Gaffer from Jordan' }));
    await waitFor(() => expect(undo.push).toHaveBeenCalled());
    await undo.push.mock.calls[0][1]();
    expect(crafts.add).toHaveBeenCalledWith('p', 'u', 'Gaffer', 'o');
    expect(onChanged).toHaveBeenCalledTimes(2);
  });
});
