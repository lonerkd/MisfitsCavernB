// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { StoryFirstRun } from './StoryFirstRun';
import { resetUiPrefs } from '@/lib/os/uiPrefs';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ supabase: { rpc, auth: {
  getSession: async () => ({ data: { session: {} } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
} } }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: () => {} }) }));

const el = <StoryFirstRun projectId="p1" projectType="Feature" isOwner scriptText="" interviewLoaded answered={false} onStart={() => {}} />;

afterEach(() => { cleanup(); resetUiPrefs(); rpc.mockReset(); });

describe('StoryFirstRun', () => {
  it('offers once the preferences are read', async () => {
    rpc.mockResolvedValue({ data: { dismissed: [] }, error: null });
    render(el);
    expect(await screen.findByRole('button', { name: 'Skip' })).toBeTruthy();
  });

  it('offers nothing, so Skip cannot overwrite the list, when they could not be read', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } });
    render(el);
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  });
});
