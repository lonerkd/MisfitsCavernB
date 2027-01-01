// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// Typing into Add link and Add note keeps things once (3.87), as a paste and Capture do: a repeat says so, and
// "Add it again" goes past the check, since removing a library item does not forget its key.
const mocks = vi.hoisted(() => ({
  keepOnce: vi.fn(),
  addNote: vi.fn(async () => ({ id: 'n1', kind: 'note' })),
  addLink: vi.fn(async () => ({ id: 'l1', kind: 'link' })),
  lookupLink: vi.fn(async () => ({ type: 'video', details: { title: 'A film', author: 'Someone' } })),
  toast: vi.fn(),
}));
vi.mock('@/lib/intake/keep', () => ({ keepOnce: mocks.keepOnce }));
vi.mock('@/lib/studio', () => ({ ACCEPTED_UPLOAD_TYPES: '', studio: { addNote: mocks.addNote, addLink: mocks.addLink, addPins: vi.fn() } }));
vi.mock('@/lib/integrations/lookup', () => ({ lookupLink: mocks.lookupLink }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));

import { AddLinkForm, AddNoteForm } from './AddMedia';

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); });

describe('Add note keeps a note once', () => {
  it('a note already kept says so and adds nothing until Add it again', async () => {
    mocks.keepOnce.mockResolvedValueOnce({ repeat: true });
    const onAdded = vi.fn();
    render(<AddNoteForm projectId="p" userId="u" onAdded={onAdded} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'The lantern flickers' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await screen.findByText('You already kept this note in this project.');
    expect(mocks.addNote).not.toHaveBeenCalled();
    expect(mocks.keepOnce).toHaveBeenCalledWith('p', 'u', 'The lantern flickers', expect.any(Function));
    fireEvent.click(screen.getByRole('button', { name: 'Add it again' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith({ id: 'n1', kind: 'note' }));
    expect(mocks.addNote).toHaveBeenCalledTimes(1);
    expect(mocks.keepOnce).toHaveBeenCalledTimes(1);
  });

  it('a new note goes through the keep and into the library', async () => {
    mocks.keepOnce.mockImplementationOnce(async (_p: string, _u: string, _raw: string, add: () => Promise<unknown>) => ({ repeat: false, value: await add() }));
    const onAdded = vi.fn();
    render(<AddNoteForm projectId="p" userId="u" onAdded={onAdded} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'New' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('You already kept this note in this project.')).toBeNull();
  });
});

describe('Add link keeps a link once', () => {
  it('a link already kept says so; editing the address clears it; Add it again adds', async () => {
    mocks.keepOnce.mockResolvedValue({ repeat: true });
    const onAdded = vi.fn();
    render(<AddLinkForm projectId="p" userId="u" onAdded={onAdded} onCancel={() => {}} />);
    const field = screen.getByLabelText('Web address');
    fireEvent.change(field, { target: { value: 'https://a.example/x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('You already kept this link in this project.');
    expect(mocks.addLink).not.toHaveBeenCalled();
    // A board waiting for its pins notes no key, as the paste path does.
    const worth = mocks.keepOnce.mock.calls[0][4] as (r: { kind: string }) => boolean;
    expect(worth({ kind: 'board' })).toBe(false);
    expect(worth({ kind: 'media' })).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add it again' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith({ id: 'l1', kind: 'link' }));
  });

  it('changing the address takes the notice away', async () => {
    mocks.keepOnce.mockResolvedValueOnce({ repeat: true });
    render(<AddLinkForm projectId="p" userId="u" onAdded={() => {}} onCancel={() => {}} />);
    const field = screen.getByLabelText('Web address');
    fireEvent.change(field, { target: { value: 'https://a.example/x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await screen.findByText('You already kept this link in this project.');
    fireEvent.change(field, { target: { value: 'https://b.example/y' } });
    expect(screen.queryByText('You already kept this link in this project.')).toBeNull();
  });
});
