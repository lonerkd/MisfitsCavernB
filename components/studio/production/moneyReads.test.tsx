// @vitest-environment jsdom
// Reads that fail in the money and paperwork views are said, with Retry: never an empty list or a $0.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ profiles: vi.fn(), vendors: vi.fn(), lines: vi.fn(), signing: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/supabase/tax-profiles', () => ({ listTaxProfiles: h.profiles, setProjectCurrency: vi.fn(), syncCreditLine: vi.fn() }));
vi.mock('@/lib/supabase/budget-fringes', () => ({ addFringe: vi.fn() }));
vi.mock('@/lib/supabase/signing', () => ({ listSigningRequests: h.signing }));
vi.mock('@/lib/studio', () => {
  const none = { rows: [], upsertLocal: vi.fn(), removeLocal: vi.fn() };
  return { DOC_KINDS: [], PAPERS_BUCKET: 'p', STATUS_LABEL: {}, docState: () => ({}), locationRows: () => [], paperworkGaps: () => [], studio: { listVendors: h.vendors, listBudgetLines: h.lines }, money: (n: number) => `$${n}`, useDocuments: () => none, useProjectLocations: () => none, useCastings: () => none };
});
vi.mock('../StudioContext', () => {
  const studio = { project: { id: 'p1', title: 'Film' }, userId: 'u1', isOwner: true, scenes: { rows: [] }, openCard: vi.fn() };
  return { useStudio: () => studio };
});
vi.mock('@/lib/roles/capabilities', () => ({ useMyCapabilities: () => ({ can: () => true, loading: false }) }));
vi.mock('@/components/roles/NeedsCapability', () => ({ NeedsCapability: () => null }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => vi.fn() }));
vi.mock('@/lib/hooks/useDraft', () => ({ useDraft: () => [null, vi.fn()] }));
vi.mock('@/lib/film/links', () => ({ syncMentions: vi.fn(), useEntities: () => ({ rows: [] }) }));
vi.mock('@/components/film/Mentions', () => ({ MentionInput: () => null, MentionText: () => null }));
vi.mock('@/components/ui/PrintButton', () => ({ PrintButton: () => null }));
vi.mock('../ToolHeader', () => ({ ToolHeader: ({ summary }: { summary?: React.ReactNode }) => <div>{summary}</div> }));
vi.mock('./useSettingsList', () => ({ useSettingsList: () => ({ items: [], shown: [], save: vi.fn(), remove: vi.fn(), canWrite: false, readOnlyReason: null }) }));
vi.mock('./RecordLinks', () => ({ LinkField: () => null, useLinkTargets: () => ({ vendors: [], budgetLines: [] }) }));
vi.mock('./ReadOnlyNote', () => ({ ReadOnlyNote: () => null }));
vi.mock('./SendForSignature', () => ({ SendForSignature: () => null, SigningStatus: () => null }));
vi.mock('./OlderPermits', () => ({ OlderPermits: () => null }));

import { TaxSection } from './TaxSection';
import { PaperworkView } from './PaperworkView';
import { PoView } from './PoView';

const offline = new Error('offline');
beforeEach(() => { h.profiles.mockResolvedValue([]); h.vendors.mockResolvedValue([]); h.lines.mockResolvedValue([]); h.signing.mockResolvedValue([]); });
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const retry = async (said: string) => {
  expect((await screen.findByRole('alert')).textContent).toContain(said);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
};

describe('reads that fail', () => {
  it('tax profiles: not "none loaded"', async () => {
    h.profiles.mockRejectedValueOnce(offline);
    render(<TaxSection lines={[]} projectCurrency="CAD" onCurrency={() => {}} onChange={() => {}} />);
    await screen.findByRole('alert');
    expect(screen.queryByText('No tax profiles are loaded.')).toBeNull();
    await retry('Could not read the tax profiles.');
    await screen.findByText('No tax profiles are loaded.');
  });
  it.each([['vendors', h.vendors, 'Could not read the vendors.'], ['signature requests', h.signing, 'Could not read the signature requests.']])('paperwork %s', async (_what, read, said) => {
    read.mockRejectedValueOnce(offline);
    render(<PaperworkView crew={[]} />);
    await retry(said);
  });
  it('the budget total on purchase orders: not $0', async () => {
    h.lines.mockRejectedValueOnce(offline);
    render(<PoView />);
    await screen.findByRole('alert');
    expect(screen.getByText(/total \(not read\)/)).toBeTruthy();
    await retry('Could not read the budget');
    await screen.findByText(/budget's \$0\.00/);
  });
});
