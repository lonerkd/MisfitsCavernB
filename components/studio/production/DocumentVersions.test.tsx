// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), approve: vi.fn(), withdraw: vi.fn(), remove: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/supabase/document-versions', () => ({ listDocumentVersions: h.list, addDocumentVersion: h.add, approveDocumentVersion: h.approve, withdrawDocumentVersion: h.withdraw, removeDocumentVersion: h.remove }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => () => Promise.resolve(true) }));
import { DocumentVersions } from './DocumentVersions';

const v = (n: number, over: Record<string, unknown> = {}) => ({ id: `v${n}`, document_id: 'm1', version_no: n, label: `cut ${n}`, external_url: null, created_at: '', approved_at: null, approved_by: null, ...over });
afterEach(() => { cleanup(); Object.values(h).forEach((f) => f.mockReset()); });

describe('DocumentVersions', () => {
  it('shows which version is approved, and no controls to someone who cannot shape', async () => {
    h.list.mockResolvedValue([v(2), v(1, { approved_at: 'x' })]);
    render(<DocumentVersions documentId="m1" canShape={false} />);
    expect(await screen.findByText(/Version 1 \(cut 1\) is approved/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add version' })).toBeNull();
  });
  it('a contributor can add and remove but is not offered approve or withdraw', async () => {
    h.list.mockResolvedValue([v(2), v(1, { approved_at: 'x' })]);
    render(<DocumentVersions documentId="m1" canShape canApprove={false} />);
    expect(await screen.findByRole('button', { name: 'Add version' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Withdraw' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2);
  });
  it('draws nothing for a viewer when there are no versions', async () => {
    h.list.mockResolvedValue([]);
    const { container } = render(<DocumentVersions documentId="m1" canShape={false} />);
    await waitFor(() => expect(h.list).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
  it('approving passes the version being replaced, and a failure is told', async () => {
    h.list.mockResolvedValue([v(2), v(1, { approved_at: 'x' })]);
    h.approve.mockResolvedValue({ error: 'nope' });
    render(<DocumentVersions documentId="m1" canShape />);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(h.approve).toHaveBeenCalledWith(expect.objectContaining({ id: 'v2' }), 'v1'));
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith('Could not approve: nope', 'error'));
  });
  it('adds a version from the label and link', async () => {
    h.list.mockResolvedValue([]);
    h.add.mockResolvedValue({ error: null });
    render(<DocumentVersions documentId="m1" canShape />);
    fireEvent.change(await screen.findByLabelText('Version label'), { target: { value: 'Final' } });
    fireEvent.change(screen.getByLabelText('Version link'), { target: { value: 'https://x.test/f' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add version' }));
    await waitFor(() => expect(h.add).toHaveBeenCalledWith('m1', 'Final', 'https://x.test/f'));
  });
});
