// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

// Light wiring tests for the money sections (slices 2 + 4): the pure math
// lives in lib/studio/labour.test.ts and lib/studio/tax.test.ts; these pin
// that LabourSection and TaxSection render their plans from the fetched
// rows and profiles, in the house mock idiom.
vi.mock('../StudioContext', () => ({
  useStudio: () => ({
    project: { id: 'p1', accent_color: null, settings: null },
    scenes: { rows: [] },
    castOf: () => [],
    userId: 'u1',
  }),
}));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/roles/capabilities', () => ({
  useMyCapabilities: () => ({ caps: new Set(['budget.write']), can: (key: string) => key === 'budget.write', loading: false, error: false }),
}));
vi.mock('@/lib/studio', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/studio')>()),
  useProjectLocations: () => ({ rows: [] }),
  useCharacters: () => ({ rows: [] }),
}));
vi.mock('@/lib/supabase/budget-labour', () => ({
  listCrewRates: async () => [{ user_id: 'u1', craft: 'Camera', day_rate: 300, status: 'confirmed' }],
  listCraftDefaults: async () => [],
  listCastings: async () => [],
  setCrewDayRate: async () => {},
  syncLabourLines: async () => ({ added: 0, updated: 0, removed: 0 }),
}));
vi.mock('@/lib/supabase/tax-profiles', () => ({
  listTaxProfiles: async () => [
    { id: 't1', name: 'GST (Alberta)', jurisdiction: 'CA-AB', kind: 'tax', basis: 'all_lines', percent: 5, created_at: '2026-01-01' },
    { id: 't2', name: 'Alberta film & TV tax credit', jurisdiction: 'CA-AB', kind: 'credit', basis: 'labour', percent: 22, created_at: '2026-01-01' },
  ],
  setProjectCurrency: async () => {},
  syncCreditLine: async () => 'none',
}));
vi.mock('@/lib/supabase/budget-fringes', () => ({ addFringe: async () => {} }));

import { LabourSection } from './LabourSection';
import { TaxSection } from './TaxSection';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('LabourSection (money slice 2)', () => {
  it('renders the priced crew row from the fetched rates', async () => {
    render(<LabourSection crew={[{ user_id: 'u1', username: 'Ada' }]} onChange={() => {}} />);
    expect(await screen.findByText('Ada')).toBeTruthy();
    expect(screen.getByText('Labour · rates × days')).toBeTruthy();
    // Ada has her own $300 rate and there are no shoot days yet, so the
    // write-to-budget action is offered and no "no rate" warning shows.
    expect(screen.getByRole('button', { name: 'Write labour lines to the budget' })).toBeTruthy();
    expect(screen.queryByText('No rate')).toBeNull();
  });
});

describe('TaxSection (money slice 4)', () => {
  it('renders the currency picker and the loaded tax profiles', async () => {
    render(<TaxSection lines={[]} projectCurrency="CAD" onCurrency={() => {}} onChange={() => {}} />);
    expect(await screen.findByText('GST (Alberta)')).toBeTruthy();
    expect(screen.getByText('Currency & tax')).toBeTruthy();
    expect((screen.getByLabelText('Project currency') as HTMLSelectElement).value).toBe('CAD');
    expect(screen.getByRole('button', { name: 'Add as a fringe' })).toBeTruthy();
    // No labour lines yet, so the Alberta credit honestly reports none.
    expect(screen.getByText('No eligible labour yet')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Alberta film & TV tax credit')).toBeTruthy());
  });
});
