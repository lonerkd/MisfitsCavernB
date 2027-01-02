// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const toast = vi.fn();
const confirm = vi.fn();
const rpc = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import { AgentsSettings } from './AgentsSection';
import { scopeList } from '@/lib/api/agent-scopes';

const TOKEN = 'cav_ab12cd34_' + 'x'.repeat(43);
const PID = '11111111-1111-4111-8111-111111111111';
const AID = '22222222-2222-4222-8222-222222222222';
const scopes = scopeList().map(({ scope, label, capability, shaper_only }) => ({ scope, label, capability, shaper_only }));

type Answer = { status: number; body?: unknown };
let answers: Record<string, Answer>;
const calls: { url: string; init?: RequestInit }[] = [];
const agent = (over: Record<string, unknown> = {}) => ({
  id: AID, name: 'Notes bot', kind: 'mcp', prefix: 'cav_ab12cd34', created_at: '2026-12-01T00:00:00Z',
  expires_at: '2099-01-01T00:00:00Z', last_used_at: null, state: 'live', grants: [], ...over,
});

beforeEach(() => {
  calls.length = 0;
  toast.mockReset();
  confirm.mockReset();
  rpc.mockReset();
  answers = { '/api/v1/agents': { status: 200, body: { items: [], scopes } } };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const key = `${init?.method ?? 'GET'} ${url}`;
    const a = answers[key] ?? answers[url] ?? { status: 404, body: { error: { code: 'not_found', message: 'Nothing was found here.', details: {} } } };
    return a.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(a.body), { status: a.status, headers: { 'Content-Type': 'application/json' } });
  }));
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async () => {}) } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function makeOne() {
  render(<AgentsSettings />);
  expect(await screen.findByText('No agents yet. Create one to connect Claude Code or a script.')).toBeTruthy();
  answers['POST /api/v1/agents'] = { status: 201, body: { id: AID, prefix: 'cav_ab12cd34', expires_at: '2099-01-01T00:00:00Z', token: TOKEN } };
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Notes bot' } });
  answers['GET /api/v1/agents'] = { status: 200, body: { items: [agent()], scopes } };
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create agent' })); });
  return screen.findByDisplayValue(TOKEN);
}

describe('Settings › Agents', () => {
  it('token_dialog_clears_on_close', async () => {
    await makeOne();
    const sent = calls.find((c) => c.init?.method === 'POST');
    expect(JSON.parse(String(sent?.init?.body))).toEqual({ name: 'Notes bot', kind: 'mcp', days: 30 });
    expect(screen.getByText('This is the only time the token is shown.')).toBeTruthy();
    // The connect line carries the token, and the dialog is the only place it is.
    expect(screen.getByText(/claude mcp add --transport http cavern .*\/api\/mcp/).textContent).toContain(TOKEN);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Done' })); });
    expect(screen.queryByDisplayValue(TOKEN)).toBeNull();
    expect(document.body.innerHTML).not.toContain(TOKEN);
    // The list shows the agent by its prefix only.
    expect(await screen.findByText('cav_ab12cd34…')).toBeTruthy();
    expect(window.location.href).not.toContain(TOKEN);
  });

  it('no_toast_contains_the_token', async () => {
    await makeOne();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy' })); });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(TOKEN);
    // A clipboard the browser refuses: the field is selected instead, and the toast says so without the token.
    (navigator.clipboard.writeText as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('denied'));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy the line' })); });
    // A refused create says why, in words.
    answers['POST /api/v1/agents'] = { status: 409, body: { error: { code: 'conflict', message: 'That cannot be done as things stand.', details: { reason: 'agent_limit', max: 10 } } } };
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Done' })); });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Another' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create agent' })); });
    expect(toast).toHaveBeenCalledWith('You already have ten live agents. Revoke one to make another.', 'error');
    expect(toast.mock.calls.length).toBeGreaterThanOrEqual(3);
    for (const [message] of toast.mock.calls) {
      expect(String(message)).not.toContain(TOKEN);
      expect(String(message)).not.toMatch(/cav_[a-z0-9]{8}_/);
    }
  });

  it('disabled_scope_shows_its_reason', async () => {
    answers['/api/v1/agents'] = { status: 200, body: { items: [agent()], scopes } };
    answers['/api/v1/projects?limit=200'] = { status: 200, body: { items: [{ id: PID, title: 'Harbour', role: 'crew' }], next: null } };
    answers[`/api/v1/projects/${PID}`] = { status: 200, body: { id: PID, events: { can_read: false } } };
    rpc.mockResolvedValue({ data: ['script.write'], error: null });
    answers[`PUT /api/v1/agents/${AID}/grants`] = { status: 403, body: { error: { code: 'forbidden', message: 'x', details: { reason: 'agents_off' } } } };
    render(<AgentsSettings />);
    const projects = await screen.findByRole('button', { name: 'Projects' });
    await act(async () => { fireEvent.click(projects); });
    fireEvent.change(await screen.findByLabelText('Add a project'), { target: { value: PID } });
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Read the budget' }).hasAttribute('disabled')).toBe(true));
    expect(rpc).toHaveBeenCalledWith('my_capabilities', { pid: PID });
    const budget = screen.getByRole('switch', { name: 'Read the budget' });
    expect(document.getElementById(budget.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Needs the Budget permission on this project');
    const log = screen.getByRole('switch', { name: 'Read the project\'s change log' });
    expect(log.hasAttribute('disabled')).toBe(true);
    expect(document.getElementById(log.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Only people who shape the project');
    // A scope the person can give is live, and a crew member's project never offers Apply directly.
    const write = screen.getByRole('switch', { name: 'Propose script and scene changes' });
    expect(write.hasAttribute('disabled')).toBe(false);
    expect(screen.getByText('Changes wait for review')).toBeTruthy();
    expect(screen.queryByText('Apply directly')).toBeNull();
    // What only the server knows (the owner switched agents off) comes back as a toast in the same words.
    await act(async () => { fireEvent.click(write); });
    const put = calls.find((c) => c.init?.method === 'PUT');
    expect(JSON.parse(String(put?.init?.body))).toEqual({ project_id: PID, scope: 'script.write' });
    expect(toast).toHaveBeenCalledWith('The owner has switched agents off on this project.', 'error');
  });

  it('revokes only after the confirm, and keeps the row, dimmed, as Revoked', async () => {
    answers['GET /api/v1/agents'] = { status: 200, body: { items: [agent()], scopes } };
    answers[`POST /api/v1/agents/${AID}/revoke`] = { status: 204 };
    render(<AgentsSettings />);
    const revoke = await screen.findByRole('button', { name: 'Revoke' });
    confirm.mockResolvedValueOnce(false);
    await act(async () => { fireEvent.click(revoke); });
    expect(calls.some((c) => c.url.endsWith('/revoke'))).toBe(false);
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Revoke Notes bot?', message: 'Anything using its token stops working at once.', danger: true }));
    confirm.mockResolvedValueOnce(true);
    answers['GET /api/v1/agents'] = { status: 200, body: { items: [agent({ state: 'revoked', revoked_at: '2026-12-28T00:00:00Z' })], scopes } };
    await act(async () => { fireEvent.click(revoke); });
    expect(calls.some((c) => c.url.endsWith('/revoke'))).toBe(true);
    expect(await screen.findByText('Revoked')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
  });

  it('says plainly when the list cannot load', async () => {
    answers['/api/v1/agents'] = { status: 500, body: { error: { code: 'internal', message: 'Something went wrong on our side.', details: {} } } };
    render(<AgentsSettings />);
    expect(await screen.findByText('Couldn’t load your agents.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
