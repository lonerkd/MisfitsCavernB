// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const plan = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => false }));
vi.mock('@/lib/account/deletion', () => ({ getDeletionPlan: () => plan(), transferProject: vi.fn(), deleteMyAccount: vi.fn() }));
import DeleteAccount from './DeleteAccount';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

// Settings on the shared primitives (3.73 Wave 4): sentence-case buttons, and the delete stays shut until the username is typed.
describe('DeleteAccount', () => {
  it('opens the plan from a sentence-case button and keeps the delete disabled until the username matches', async () => {
    plan.mockResolvedValue({ username: 'sam', solo: [{ id: 'p1', title: 'Pier' }], shared: [] });
    render(<DeleteAccount userId="u1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account…' }));
    const remove = await screen.findByRole('button', { name: 'Delete my account' });
    expect((remove as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'sam' } });
    expect((remove as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Delete account…' })).toBeTruthy();
  });

  it('a project shared with others must be handed over first, with its new owner picked by name', async () => {
    plan.mockResolvedValue({ username: 'sam', solo: [], shared: [{ id: 'p2', title: 'Dock', crew: [{ id: 'u2', username: 'jordan', role: 'contributor' }] }] });
    render(<DeleteAccount userId="u1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account…' }));
    expect(await screen.findByText('First, hand these over')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'New owner of Dock' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hand over' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Delete my account' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
