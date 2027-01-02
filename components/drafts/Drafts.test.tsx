// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const toast = vi.fn();
const confirm = vi.fn(async () => true);
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));
const sentSheets = vi.fn(async () => new Set<string>());
vi.mock('@/lib/supabase/sent-call-sheets', () => ({ shootDaysWithSentSheets: (...a: unknown[]) => sentSheets(...(a as [])) }));
import { DraftsList } from './DraftsList';
import { DraftView, refusalWords } from './DraftView';
import { DraftError, type DraftItem, type RegistryTable } from '@/lib/drafts/api';

const draft = (over: Partial<DraftItem> = {}): DraftItem => ({
  id: 'd1', owner_id: 'me', agent_id: null, name: 'Tidy names', tools: ['things'], state: 'open', shared: false, expires_at: '2027-01-15T12:00:00Z',
  submitted_at: null, updated_at: '2027-01-02T00:00:00Z', counts: { staged: 1, conflict: 0, applied: 0 }, ...over,
});
const tables: RegistryTable[] = [{ table: 'project_items', tool: 'things', label: 'thing', ops: ['insert', 'update', 'delete'], always_review: false, row_scoped: false,
  columns: [{ name: 'label', label: 'label', insertable: true, updatable: true, allowed: null }, { name: 'kind', label: 'kind', insertable: true, updatable: false, allowed: null }] }];
const change = { id: 7, table: 'project_items', row_id: 'r1', op: 'update', base_event: 12, status: 'staged', patch: { label: 'Cold open' }, base: { label: 'Opening' }, conflict: null, row_scoped: false };

type Reply = { status: number; body: unknown };
let routes: Array<{ m: (u: string, i?: RequestInit) => boolean; r: Reply | (() => Reply) }> = [];
const calls: Array<{ url: string; init?: RequestInit }> = [];
const route = (m: (u: string, i?: RequestInit) => boolean, r: Reply | (() => Reply)) => { routes.push({ m, r }); };
beforeEach(() => {
  routes = []; calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const hit = routes.find((x) => x.m(url, init));
    const r = hit ? (typeof hit.r === 'function' ? hit.r() : hit.r) : { status: 404, body: { error: { code: 'not_found', details: {} } } };
    return { ok: r.status < 300, status: r.status, text: async () => (r.body == null ? '' : JSON.stringify(r.body)) };
  }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const method = (i?: RequestInit) => i?.method ?? 'GET';

describe('the Drafts list', () => {
  it('groups drafts with their state words and the expiry, and explains drafts on first run', async () => {
    route((u) => u.includes('/sandboxes?state=in_review'), { status: 200, body: { items: [], next: null } });
    route((u) => u.includes('/sandboxes?state=open'), { status: 200, body: { items: [draft({ id: 'a', agent_id: 'ag', name: 'Agent tidy' }), draft({ id: 'b', owner_id: 'jo', shared: true, name: 'Jo’s ideas' })], next: null } });
    route((u) => u.endsWith('/registry'), { status: 200, body: { tables } });
    render(<DraftsList projectId="p1" me="me" />);
    await screen.findByText('Your agents’ drafts');
    expect(screen.getByText('Shared with you')).toBeTruthy();
    expect(screen.getByText(/keeps changes to this project to yourself/)).toBeTruthy();
    expect(screen.getAllByText(/Kept until .* unless you change it/).length).toBeGreaterThan(0);
    expect(screen.getByText(/1 change · Shared/)).toBeTruthy();
  });

  it('starts a draft for every tool the registry names', async () => {
    route((u) => u.includes('/sandboxes?'), { status: 200, body: { items: [], next: null } });
    route((u) => u.endsWith('/registry'), { status: 200, body: { tables: [...tables, { ...tables[0], table: 'scenes', tool: 'scenes' }] } });
    route((u, i) => u.endsWith('/sandboxes') && method(i) === 'POST', { status: 201, body: { id: 'new' } });
    render(<DraftsList projectId="p1" me="me" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Start a draft' }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/sandboxes') && method(c.init) === 'POST')).toBe(true));
    const sent = JSON.parse(String(calls.find((c) => method(c.init) === 'POST')!.init!.body));
    expect(sent).toEqual({ name: 'My draft', tools: ['things', 'scenes'] });
  });
});

describe('a draft opened', () => {
  const view = (over: Partial<DraftItem> = {}) => render(<DraftView projectId="p1" draft={draft(over)} me="me" tables={tables} onChanged={() => {}} />);

  it('edits a staged field in place and restages it on its own read', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [change] } });
    route((u, i) => u.endsWith('/changes') && method(i) === 'PUT', { status: 200, body: { items: [] } });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('label'), { target: { value: 'Prologue' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save the change' }));
    await waitFor(() => expect(calls.some((c) => method(c.init) === 'PUT')).toBe(true));
    const body = JSON.parse(String(calls.find((c) => method(c.init) === 'PUT')!.init!.body));
    expect(body.changes[0]).toMatchObject({ table: 'project_items', op: 'update', row_id: 'r1', base_event: 12, patch: { label: 'Prologue' } });
  });

  it('removes a change from the draft', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [change] } });
    route((u, i) => u.endsWith('/changes/7') && method(i) === 'DELETE', { status: 204, body: null });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Remove from draft' }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/changes/7'))).toBe(true));
  });

  it('keeps a draft open with its marks when applying meets a conflict', async () => {
    let n = 0;
    route((u) => u.endsWith('/sandboxes/d1'), () => ({ status: 200, body: { ...draft(), changes: [n++ === 0 ? change
      : { ...change, status: 'conflict', conflict: { kind: 'changed', columns: [{ name: 'label', base: 'Opening', current: 'Prologue', yours: 'Cold open' }] } }] } }));
    route((u) => u.endsWith('/submit'), { status: 409, body: { error: { code: 'conflict', details: { reason: 'conflict' } } } });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Apply now' }));
    await screen.findByText(/now Prologue/);
    expect(toast).toHaveBeenCalledWith('Someone changed these since. Look at the marked fields.', 'error');
  });

  it('asks before deleting, and shows someone else’s draft without controls', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [change] } });
    route((u) => u.endsWith('/abandon'), { status: 200, body: { state: 'abandoned' } });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete draft' }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/abandon'))).toBe(true));
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ danger: true, title: 'Delete this draft?' }));
    cleanup();
    view({ owner_id: 'jo', shared: true });
    await screen.findByText(/Change the label of “Opening”/);
    expect(screen.queryByRole('button', { name: /Apply now|Delete draft|Edit/ })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('lets you delete your agent’s draft but not edit or share it', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [change] } });
    view({ agent_id: 'ag' });
    await screen.findByRole('button', { name: 'Delete draft' });
    expect(screen.queryByRole('button', { name: 'Apply now' })).toBeNull();
    expect(screen.getByText(/made by your agent/)).toBeTruthy();
  });

  it('lets you withdraw your own draft while it waits for review', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft({ state: 'in_review' }), changes: [change] } });
    view({ state: 'in_review' });
    await screen.findByRole('button', { name: 'Delete draft' });
    expect(screen.queryByRole('button', { name: 'Apply now' })).toBeNull();
  });

  it('offers no in-place edit for a row-scoped change, whose values the list holds back', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [{ ...change, table: 'media', row_scoped: true, patch: { title: null }, base: null }] } });
    render(<DraftView projectId="p1" draft={draft()} me="me" tables={[...tables, { ...tables[0], table: 'media', tool: 'library', row_scoped: true, columns: [{ name: 'title', label: 'title', insertable: true, updatable: true, allowed: null }] }]} onChanged={() => {}} />);
    await screen.findByRole('button', { name: 'Remove from draft' });
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('reads a conflicted row again before restaging an edit, so the next apply can go through', async () => {
    const conflicted = { ...change, status: 'conflict', conflict: { kind: 'changed', columns: [{ name: 'label', base: 'Opening', current: 'Prologue', yours: 'Cold open' }] } };
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [conflicted] } });
    route((u) => u.endsWith('/versions'), { status: 200, body: { items: [{ table: 'project_items', id: 'r1', version: 15 }] } });
    route((u, i) => u.endsWith('/changes') && method(i) === 'PUT', { status: 200, body: { items: [] } });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save the change' }));
    await waitFor(() => expect(calls.some((c) => method(c.init) === 'PUT')).toBe(true));
    const body = JSON.parse(String(calls.find((c) => method(c.init) === 'PUT')!.init!.body));
    expect(body.changes[0]).toMatchObject({ base_event: 15, base: { label: 'Prologue' } });
  });

  it('warns before applying a new date to a day whose call sheet was sent', async () => {
    sentSheets.mockResolvedValueOnce(new Set(['day-1']));
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [{ ...change, table: 'shoot_days', row_id: 'day-1', patch: { shoot_date: '2027-02-02' } }] } });
    view();
    await screen.findByText(/This day has a sent call sheet/);
  });

  it('brings a draft up to date and says what it found', async () => {
    route((u) => u.endsWith('/sandboxes/d1'), { status: 200, body: { ...draft(), changes: [change] } });
    route((u) => u.endsWith('/rebase'), { status: 200, body: { sandbox_id: 'd1', state: 'open', moved: 1, conflicts: [] } });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Bring up to date' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Brought up to date', 'success'));
    cleanup(); toast.mockClear();
    route((u) => u.endsWith('/rebase'), { status: 200, body: { sandbox_id: 'd1', state: 'open', moved: 0, conflicts: [{ change_id: 7 }] } });
    routes = routes.filter((r, k) => k !== routes.findIndex((x) => x.m('/api/v1/sandboxes/d1/rebase')));
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'Bring up to date' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('1 change clashes with what changed since. Look at the marked fields.', 'error'));
  });

  it('words the open-draft cap plainly', () => {
    expect(refusalWords(new DraftError(409, 'conflict', 'sandbox_limit'))).toMatch(/Send or delete one first/);
  });
});
