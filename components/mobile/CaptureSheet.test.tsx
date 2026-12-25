// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';

type P = { id: string; title: string };
const state = vi.hoisted(() => ({ projects: [] as P[], active: null as P | null, loading: false, capture: vi.fn(), toast: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/os', () => ({
  useSession: () => ({ userId: 'u', status: 'authed' }),
  useProject: () => ({ projects: state.projects, loading: state.loading, activeProject: state.active, setActiveProject: vi.fn() }),
}));
vi.mock('@/lib/os/overlayStack', () => ({ useOverlayLayer: () => {} }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
vi.mock('@/lib/pocket/outbox', () => ({ capture: (...a: unknown[]) => state.capture(...a), discard: vi.fn(), flush: vi.fn(), listOutbox: async () => [], OUTBOX_EVENT: 'mc:outbox' }));

import { CaptureSheet } from './Capture';

const last = { id: 'p-last', title: 'Last used' }, newest = { id: 'p-new', title: 'Newest' };
const picker = () => screen.getByLabelText('Project to capture into') as HTMLSelectElement;
const field = (name: string) => screen.getByLabelText(name, { exact: true }) as HTMLInputElement;
const press = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };

beforeEach(() => {
  Object.assign(state, { projects: [newest, last], active: last, loading: false });
  state.toast.mockReset();
  state.capture.mockReset().mockImplementation(async (c: { id: string }) => ({ sent: [c.id], repeats: [], waiting: 0, failed: [], offline: false }));
});
afterEach(cleanup);

describe('where a capture goes', () => {
  it('goes to the last-used project when the list lands after the sheet is open', async () => {
    Object.assign(state, { projects: [], active: null, loading: true });
    const view = render(<CaptureSheet onClose={() => {}} start={{ mode: 'note', text: 'Fog horn' }} />);
    Object.assign(state, { projects: [newest, last], active: last, loading: false });
    view.rerender(<CaptureSheet onClose={() => {}} start={{ mode: 'note', text: 'Fog horn' }} />);
    expect(picker().value).toBe('p-last');
    await press('Save note');
    expect(state.capture.mock.calls[0][0]).toMatchObject({ projectId: 'p-last', text: 'Fog horn' });
  });

  it('keeps the project the person picked', async () => {
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'note', text: 'x' }} />);
    fireEvent.change(picker(), { target: { value: 'p-new' } });
    await press('Save note');
    expect(state.capture.mock.calls[0][0]).toMatchObject({ projectId: 'p-new' });
  });

  it('says a repeat was already kept instead of claiming it was added', async () => {
    state.capture.mockImplementationOnce(async (c: { id: string }) => ({ sent: [c.id], repeats: [c.id], waiting: 0, failed: [], offline: false }));
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'note', text: 'x' }} />);
    await press('Save note');
    expect(state.toast).toHaveBeenCalledWith('The note was already in Last used, so it was not added again.', 'info');
  });

  it('never says an earlier capture is in a project picked afterwards', async () => {
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'note', text: 'x' }} />);
    await press('Save note');
    expect(document.body.textContent).toContain('in Last used.');
    fireEvent.change(picker(), { target: { value: 'p-new' } });
    expect(document.body.textContent).not.toContain('in Newest.');
  });
});

describe('what was typed is not lost', () => {
  it('keeps the words when this phone cannot store the note', async () => {
    state.capture.mockRejectedValue(new Error('QuotaExceededError'));
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'note', text: 'Ferry at six' }} />);
    await press('Save note');
    expect(field('Note').value).toBe('Ferry at six');
  });

  it('keeps the address when this phone cannot store the link', async () => {
    state.capture.mockRejectedValue(new Error('QuotaExceededError'));
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'link', url: 'https://example.com' }} />);
    await press('Add link');
    expect(field('Web address').value).toBe('https://example.com');
  });
});

describe('links', () => {
  it('takes a bare address and adds https', async () => {
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'link' }} />);
    fireEvent.change(field('Web address'), { target: { value: 'example.com/x' } });
    expect(field('Web address').validity.valid).toBe(true);
    await press('Add link');
    expect(state.capture.mock.calls[0][0]).toMatchObject({ url: 'https://example.com/x' });
  });

  it('says so, and keeps the text, when it is not an address', async () => {
    render(<CaptureSheet onClose={() => {}} start={{ mode: 'link' }} />);
    fireEvent.change(field('Web address'), { target: { value: 'the blue house' } });
    await press('Add link');
    expect(state.capture).not.toHaveBeenCalled();
    expect(state.toast).toHaveBeenCalledWith(expect.stringMatching(/web address/), 'error');
    expect(field('Web address').value).toBe('the blue house');
  });
});

describe('with no project yet', () => {
  it('offers to start one', () => {
    Object.assign(state, { projects: [], active: null });
    render(<CaptureSheet onClose={() => {}} />);
    expect(screen.getByRole('link', { name: 'Start a project' }).getAttribute('href')).toBe('/projects?new=Notes');
  });
});
