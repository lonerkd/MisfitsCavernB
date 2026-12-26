// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

const { getSession, stale } = vi.hoisted(() => ({ getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })), stale: vi.fn(() => ["p1"]) }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { auth: { getSession } } }));
vi.mock('@/lib/offline/refresh-kept', () => ({ staleKeptProjects: stale, refreshKept: vi.fn(async () => 1) }));

import { KeptRefresher } from './KeptRefresher';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); Reflect.deleteProperty(navigator, 'connection'); });

describe('KeptRefresher', () => {
  it('does not start the quiet refresh on Data Saver, and does on a normal link', async () => {
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    render(<KeptRefresher />);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(getSession).not.toHaveBeenCalled();
    cleanup();
    Object.defineProperty(navigator, 'connection', { value: { saveData: false, effectiveType: '4g' }, configurable: true });
    render(<KeptRefresher />);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(getSession).toHaveBeenCalled();
  });
});
