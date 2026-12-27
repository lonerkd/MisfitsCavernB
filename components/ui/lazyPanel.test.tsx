// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { lazyPanel } from './lazyPanel';

const online = (on: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on);
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const Loaded = ({ name }: { name: string }) => <p>search for {name}</p>;
const chunk = () => Object.assign(new Error('Loading chunk 1 failed'), { name: 'ChunkLoadError' });

class Catch extends React.Component<{ children: React.ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() { return this.state.error ? <p>page error: {this.state.error.message}</p> : this.props.children; }
}

describe('lazyPanel', () => {
  it('offline, says so in place when the code cannot be fetched, and loads it when the connection is back', async () => {
    online(false);
    const load = vi.fn().mockRejectedValueOnce(chunk()).mockResolvedValue(Loaded);
    const Panel = lazyPanel<typeof Loaded>(load, { what: 'The address search' });
    render(<Panel name="Dock" />);
    expect((await screen.findByRole('status')).textContent).toContain('The address search could not load');
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(await screen.findByText('search for Dock')).toBeTruthy();
  });

  it.each([['online, as after a new deploy', true, chunk()], ['for a fault that is not a missing file', false, new Error('boom')]])(
    'still throws to the page %s', async (_when, on, error) => {
      online(on);
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const Panel = lazyPanel<() => null>(() => Promise.reject(error), { what: 'This' });
      render(<Catch><Panel /></Catch>);
      expect(await screen.findByText(`page error: ${error.message}`)).toBeTruthy();
    });

  it('a request refused for a moment right after the signal returns is tried again, not thrown to the page', async () => {
    const on = online(false);
    const load = vi.fn().mockRejectedValueOnce(chunk()).mockRejectedValueOnce(chunk()).mockResolvedValue(Loaded);
    const Panel = lazyPanel<typeof Loaded>(load, { what: 'The address search' });
    render(<Panel name="Dock" />);
    await screen.findByRole('status');
    on.mockReturnValue(true);
    await act(async () => { window.dispatchEvent(new Event('online')); }); // refused once more, now online
    expect(await screen.findByText('search for Dock', undefined, { timeout: 3000 })).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('the settling window starts when the signal returns, not when the load first failed (offline for minutes)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const on = online(false);
    const load = vi.fn().mockRejectedValueOnce(chunk()).mockRejectedValueOnce(chunk()).mockResolvedValue(Loaded);
    const Panel = lazyPanel<typeof Loaded>(load, { what: 'The address search' });
    render(<Panel name="Dock" />);
    await screen.findByRole('status');
    vi.setSystemTime(Date.now() + 120_000); // offline for two minutes
    on.mockReturnValue(true);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(await screen.findByText('search for Dock', undefined, { timeout: 3000 })).toBeTruthy();
    vi.useRealTimers();
  });

  it('shows its loading state once, and is there at once the next time', async () => {
    const load = vi.fn().mockResolvedValue(Loaded);
    const Panel = lazyPanel<typeof Loaded>(load, { loading: () => <p>loading</p> });
    const first = render(<Panel name="A" />);
    expect(screen.getByText('loading')).toBeTruthy();
    await screen.findByText('search for A');
    first.unmount();
    render(<Panel name="B" />);
    expect(screen.getByText('search for B')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('offline, a dialog part says so in a dialog that can be closed', async () => {
    online(false);
    const onClose = vi.fn();
    const Panel = lazyPanel<(p: { onClose: () => void }) => null>(() => Promise.reject(chunk()), { dialog: true });
    render(<Panel onClose={onClose} />);
    expect((await screen.findByRole('dialog', { name: 'Could not load' })).textContent).toContain('could not load');
    act(() => { screen.getByRole('button', { name: 'Close' }).click(); });
    expect(onClose).toHaveBeenCalled();
  });

  it('offline, a silent part shows nothing and still arrives on reconnect', async () => {
    online(false);
    const load = vi.fn().mockRejectedValueOnce(chunk()).mockResolvedValue(Loaded);
    const Panel = lazyPanel<typeof Loaded>(load, { silent: true });
    const { container } = render(<Panel name="Keys" />);
    await act(async () => {});
    expect(container.textContent).toBe('');
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(await screen.findByText('search for Keys')).toBeTruthy();
  });
});
