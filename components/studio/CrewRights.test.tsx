// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('@/lib/roles/capabilities', () => ({
  loadCapabilityCatalog: () => Promise.resolve({ defs: [], templates: new Map() }),
  addCrewCraft: vi.fn(), removeCrewCraft: vi.fn(), setCapabilityOverride: vi.fn(), capabilitySource: () => null, groupByArea: () => [],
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
