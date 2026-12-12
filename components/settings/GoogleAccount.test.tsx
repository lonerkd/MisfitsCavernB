// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const toast = vi.fn();
const confirm = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));

import { GoogleAccount } from './GoogleAccount';

type Answer = { status: number; body: unknown };
let answers: Record<string, Answer>;
const calls: { url: string; init?: RequestInit }[] = [];

beforeEach(() => {
  calls.length = 0;
  toast.mockReset();
  confirm.mockReset();
  answers = {};
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const a = answers[url] ?? { status: 404, body: {} };
    return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'Content-Type': 'application/json' } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.history.replaceState(null, '', '/settings'); });

const status = (body: unknown) => { answers['/api/google/status'] = { status: 200, body }; };

describe('Settings › Google', () => {
  it('says plainly when the site has no Google set up', async () => {
    status({ configured: false, maps: false, account: null });
    render(<GoogleAccount />);
    expect(await screen.findByText(/isn’t set up on this site yet/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('offers to connect, and starts Google’s sign-in', async () => {
    status({ configured: true, maps: false, account: null });
    answers['/api/google/connect'] = { status: 400, body: { error: 'Sign in first.' } };
    render(<GoogleAccount />);
    const connect = await screen.findByRole('button', { name: /Connect Google/ });
    await act(async () => { fireEvent.click(connect); });
    const sent = calls.find((c) => c.url === '/api/google/connect');
    expect(JSON.parse(String(sent?.init?.body))).toMatchObject({ features: [] });
    // A refusal is said, not swallowed.
    expect(toast).toHaveBeenCalledWith('Sign in first.', 'error');
  });

  it('shows the account, what it may do, and asks one feature at a time', async () => {
    status({ configured: true, maps: true, account: { email: 'sam@example.test', features: ['meet'] } });
    answers['/api/google/connect'] = { status: 503, body: { error: 'Google is not set up on this site yet.' } };
    render(<GoogleAccount />);
    expect(await screen.findByText('sam@example.test')).toBeTruthy();
    expect(screen.getByText('ALLOWED')).toBeTruthy();
    const allow = screen.getByRole('button', { name: 'Allow Gmail' });
    await act(async () => { fireEvent.click(allow); });
    const sent = calls.find((c) => c.url === '/api/google/connect');
    expect(JSON.parse(String(sent?.init?.body))).toMatchObject({ features: ['gmail'] });
  });

  it('disconnects only after a confirm, then reloads', async () => {
    status({ configured: true, maps: false, account: { email: 'sam@example.test', features: [] } });
    answers['/api/google/disconnect'] = { status: 200, body: { ok: true } };
    render(<GoogleAccount />);
    const button = await screen.findByRole('button', { name: /Disconnect/ });
    confirm.mockResolvedValueOnce(false);
    await act(async () => { fireEvent.click(button); });
    expect(calls.some((c) => c.url === '/api/google/disconnect')).toBe(false);
    confirm.mockResolvedValueOnce(true);
    status({ configured: true, maps: false, account: null });
    await act(async () => { fireEvent.click(button); });
    expect(calls.some((c) => c.url === '/api/google/disconnect')).toBe(true);
    expect(toast).toHaveBeenCalledWith('Google disconnected.', 'success');
    await waitFor(() => expect(screen.getByRole('button', { name: /Connect Google/ })).toBeTruthy());
  });

  it('says what happened on the way back from Google, once', async () => {
    window.history.replaceState(null, '', '/settings?google=declined');
    status({ configured: true, maps: false, account: null });
    render(<GoogleAccount />);
    await screen.findByRole('button', { name: /Connect Google/ });
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/declined/), 'error');
    expect(window.location.search).toBe('');
  });
});
