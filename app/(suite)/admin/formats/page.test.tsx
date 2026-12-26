// @vitest-environment jsdom
// A save that did not touch the stages leaves the stored ones alone; one that did sends them.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const update = vi.hoisted(() => vi.fn(async (_name: string, _input: Record<string, unknown>) => null));
const format = { name: 'Anime', blurb: '', icon: 'film', script_format: 'screenplay', kinds: [], shape: null, rules: { skip_phases: [], phase_labels: {}, skip_milestones: [], stages: [{ id: 'board', label: 'Storyboard', phase: 'pre-production', milestones: ['casting'] }] } };
vi.mock('@/lib/formats/formats', () => ({ loadFormats: async () => [format] }));
vi.mock('@/lib/supabase/admin-formats', () => ({ updateFormat: update, addFormat: vi.fn(), removeFormat: vi.fn() }));
vi.mock('@/lib/supabase/admin-path', () => ({ loadRuleEdits: async () => [] }));
vi.mock('@/components/admin/CatalogueFeed', () => ({ CatalogueFeed: () => null }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));

import AdminFormatsPage from './page';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const edit = async () => {
  render(<AdminFormatsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Anime' }));
  await screen.findByLabelText('Stage 1 name');
};
const save = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(update).toHaveBeenCalled());
  return update.mock.calls[0][1];
};

describe('/admin/formats stages', () => {
  it('does not send untouched stages', async () => {
    await edit();
    expect((await save()).stages).toBeUndefined();
  });
  it('sends them once one is renamed', async () => {
    await edit();
    fireEvent.change(screen.getByLabelText('Stage 1 name'), { target: { value: 'Boards' } });
    expect((await save()).stages).toMatchObject([{ id: 'board', label: 'Boards' }]);
  });
});
