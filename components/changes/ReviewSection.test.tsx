// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const toast = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
const sentDays = vi.fn(async (_p: string, _ids: readonly string[]) => new Set<string>());
vi.mock('@/lib/supabase/sent-call-sheets', () => ({ shootDaysWithSentSheets: (p: string, ids: readonly string[]) => sentDays(p, ids) }));
vi.mock('@/lib/supabase/review-names', () => ({
  reviewNames: async () => ({ people: new Map([['u-jordan', 'jordan']]), agents: new Map([['ag1', 'Notes bot']]) }),
}));
import { ReviewSection } from './ReviewSection';

const sandbox = (over: Record<string, unknown> = {}) => ({
  id: 'sb1', owner_id: 'u-jordan', agent_id: null, name: 'Tidy the props', state: 'in_review', shared: true,
  submitted_at: '2027-01-01T10:00:00Z', updated_at: '2027-01-01T10:00:00Z', counts: { staged: 2, conflict: 0, applied: 0 }, ...over,
});
const change = (over: Record<string, unknown> = {}) => ({
  id: 1, table: 'project_items', row_id: 'r1', op: 'update', status: 'staged', patch: { label: 'Cold open' }, base: { label: 'Opening' }, conflict: null, row_scoped: false, ...over,
});

type Reply = { status: number; body: unknown };
let routes: Array<{ match: (url: string, init?: RequestInit) => boolean; reply: Reply | (() => Reply) }> = [];
const calls: Array<{ url: string; init?: RequestInit }> = [];
function route(match: (url: string, init?: RequestInit) => boolean, reply: Reply | (() => Reply)) { routes.push({ match, reply }); }

beforeEach(() => {
  routes = [];
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const r = routes.find((x) => x.match(url, init));
    const reply = r ? (typeof r.reply === 'function' ? r.reply() : r.reply) : { status: 404, body: null };
    return { status: reply.status, text: async () => (reply.body == null ? '' : JSON.stringify(reply.body)) };
  }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

const list = (items: unknown[], open: unknown[] = []) => {
  route((u) => u.includes('state=in_review'), { status: 200, body: { items, next: null } });
  route((u) => u.includes('state=open'), { status: 200, body: { items: open, next: null } });
};

describe('the Changes page shows what waits for review', () => {
  it('says nothing is waiting, and lists no drafts of the reader’s own', async () => {
    list([], [sandbox({ id: 'mine', owner_id: 'me', state: 'open' })]);
    render(<ReviewSection projectId="p1" me="me" onApplied={() => {}} />);
    await screen.findByText('Nothing waiting for review.');
    expect(screen.queryByText('Shared drafts')).toBeNull();
  });

  it('applies a submitted sandbox, tells the count and refreshes the list', async () => {
    const onApplied = vi.fn();
    list([sandbox()]);
    route((u) => u.endsWith('/sandboxes/sb1'), { status: 200, body: { sandbox: sandbox(), changes: [change(), change({ id: 2, op: 'insert', patch: { label: 'Opening scene', kind: 'prop' } })] } });
    route((u) => u.endsWith('/sandboxes/sb1/decide'), { status: 200, body: { ok: true, state: 'merged', applied: [{}, {}] } });
    render(<ReviewSection projectId="p1" me="me" onApplied={onApplied} />);
    fireEvent.click(await screen.findByRole('button', { name: /Tidy the props/ }));
    expect((await screen.findByText(/jordan/)).textContent).toContain('2 changes');
    await screen.findByText(/Opening → Cold open/);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(onApplied).toHaveBeenCalledTimes(1));
    const decide = calls.find((c) => c.url.endsWith('/decide'))!;
    expect(JSON.parse(String(decide.init?.body))).toEqual({ decision: 'apply' });
    expect(toast).toHaveBeenCalledWith('Applied 2 changes', 'success');
    await screen.findByText('Nothing waiting for review.');
  });

  it('keeps a sandbox in conflict open and marks the fields that moved', async () => {
    list([sandbox({ agent_id: 'ag1' })]);
    let read = 0;
    route((u) => u.endsWith('/sandboxes/sb1'), () => {
      read += 1;
      return read === 1
        ? { status: 200, body: { changes: [change()] } }
        : { status: 200, body: { changes: [change({ status: 'conflict', conflict: { kind: 'changed', columns: [{ name: 'label', base: 'Opening', current: 'Prologue', yours: 'Cold open' }] } })] } };
    });
    route((u) => u.endsWith('/decide'), { status: 409, body: { error: { code: 'conflict' } } });
    const onApplied = vi.fn();
    render(<ReviewSection projectId="p1" me="me" onApplied={onApplied} />);
    fireEvent.click(await screen.findByRole('button', { name: /Tidy the props/ }));
    expect((await screen.findByText(/Notes bot/)).textContent).toContain('for jordan');
    await screen.findByText(/Opening → Cold open/);
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await screen.findByText(/now Prologue/);
    expect(toast).toHaveBeenCalledWith('Someone changed these since. Look at the marked fields.', 'error');
    expect(onApplied).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Apply' })).toBeTruthy();
  });

  it('turns a sandbox down with the note written for it', async () => {
    list([sandbox()]);
    route((u) => u.endsWith('/sandboxes/sb1'), { status: 200, body: { changes: [change()] } });
    route((u) => u.endsWith('/decide'), { status: 200, body: { ok: true, state: 'rejected' } });
    render(<ReviewSection projectId="p1" me="me" onApplied={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Tidy the props/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Turn down' }));
    fireEvent.change(screen.getByLabelText('Why (optional)'), { target: { value: 'Keep the old label' } });
    fireEvent.click(screen.getByRole('button', { name: 'Turn down' }));
    await screen.findByText('Nothing waiting for review.');
    const decide = calls.find((c) => c.url.endsWith('/decide'))!;
    expect(JSON.parse(String(decide.init?.body))).toEqual({ decision: 'reject', note: 'Keep the old label' });
  });

  it('shows a row-scoped table’s field names and not its values', async () => {
    list([sandbox()]);
    route((u) => u.endsWith('/sandboxes/sb1'), { status: 200, body: { changes: [change({ row_scoped: true, base: { label: null } })] } });
    render(<ReviewSection projectId="p1" me="me" onApplied={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Tidy the props/ }));
    await screen.findByRole('button', { name: 'Apply' });
    expect(screen.queryByText(/→/)).toBeNull();
  });

  it('lists someone else’s shared draft without Apply', async () => {
    list([], [sandbox({ id: 'sb2', state: 'open', submitted_at: null, name: 'Draft props' })]);
    route((u) => u.endsWith('/sandboxes/sb2'), { status: 200, body: { changes: [change()] } });
    render(<ReviewSection projectId="p1" me="me" onApplied={() => {}} />);
    await screen.findByText('Shared drafts');
    fireEvent.click(screen.getByRole('button', { name: /Draft props/ }));
    await screen.findByText(/Opening → Cold open/);
    expect(screen.queryByRole('button', { name: 'Apply' })).toBeNull();
  });

  it('warns when a drafted date change is for a day with a sent call sheet, and not otherwise', async () => {
    list([sandbox()]);
    route((u) => u.endsWith('/sandboxes/sb1'), { status: 200, body: { changes: [
      change({ id: 1, table: 'shoot_days', row_id: 'day-3', patch: { shoot_date: '2027-02-14' }, base: { shoot_date: '2027-02-13' } }),
      change({ id: 2, table: 'shoot_days', row_id: 'day-4', patch: { shoot_date: '2027-02-15' }, base: { shoot_date: '2027-02-14' } }),
    ] } });
    sentDays.mockResolvedValueOnce(new Set(['day-3']));
    render(<ReviewSection projectId="p1" me="me" onApplied={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Tidy the props/ }));
    const lines = await screen.findAllByText(/has a sent call sheet/);
    expect(lines).toHaveLength(1);
    expect(sentDays).toHaveBeenCalledWith('p1', ['day-3', 'day-4']);
  });
});
