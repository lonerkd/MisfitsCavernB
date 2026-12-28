// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const toast = vi.fn();
const confirm = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));

import { ProjectAgentsBody } from './ProjectAgentsPanel';

const PID = '11111111-1111-4111-8111-111111111111';
const AID = '22222222-2222-4222-8222-222222222222';
const calls: { url: string; init?: RequestInit }[] = [];
let listing: unknown;

beforeEach(() => {
  calls.length = 0;
  toast.mockReset();
  confirm.mockReset();
  listing = {
    policy: 'members', is_default: true,
    items: [{ agent_id: AID, name: 'Notes bot', owner_id: 'u', owner_username: 'jordan', scopes: [{ scope: 'items.read', label: 'Read things and links' }, { scope: 'script.read', label: 'Read scripts and scenes' }], apply_modes: ['review'], last_used_at: null, live: true }],
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (init?.method === 'DELETE') return new Response(null, { status: 204 });
    if (init?.method === 'PUT') return new Response(JSON.stringify({ policy: JSON.parse(String(init.body)).policy }), { status: 200 });
    return new Response(JSON.stringify(listing), { status: 200 });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Project › Agents', () => {
  it('marks the default while the creator has not chosen, and Off says when agents stop', async () => {
    render(<ProjectAgentsBody projectId={PID} />);
    expect(await screen.findByRole('button', { name: 'Members’ agents (default)' })).toBeTruthy();
    expect(screen.getByText('jordan · Notes bot')).toBeTruthy();
    expect(screen.getByText('Review first · Not used yet ·', { exact: false })).toBeTruthy();
    listing = { ...(listing as object), policy: 'off', is_default: false };
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Off' })); });
    const put = calls.find((c) => c.init?.method === 'PUT');
    expect(put?.url).toBe(`/api/v1/projects/${PID}/agents/policy`);
    expect(JSON.parse(String(put?.init?.body))).toEqual({ policy: 'off' });
    expect(screen.getByText('Agents stop on their next request.')).toBeTruthy();
    expect(screen.queryByText(/\(default\)/)).toBeNull();
  });

  it('removes an agent with one call per scope, after the confirm', async () => {
    render(<ProjectAgentsBody projectId={PID} />);
    const remove = await screen.findByRole('button', { name: 'Remove' });
    confirm.mockResolvedValueOnce(true);
    await act(async () => { fireEvent.click(remove); });
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Remove jordan’s Notes bot?', danger: true }));
    const deletes = calls.filter((c) => c.init?.method === 'DELETE').map((c) => c.url);
    expect(deletes).toEqual([
      `/api/v1/agents/${AID}/grants?project=${PID}&scope=items.read`,
      `/api/v1/agents/${AID}/grants?project=${PID}&scope=script.read`,
    ]);
    expect(toast).toHaveBeenCalledWith('jordan’s Notes bot is removed from this project.', 'success');
  });
});
