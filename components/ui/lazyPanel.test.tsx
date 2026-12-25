// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { lazyPanel } from './lazyPanel';

afterEach(cleanup);
const Loaded = ({ name }: { name: string }) => <p>search for {name}</p>;

describe('lazyPanel', () => {
  it('says so in place when the code cannot be fetched, and loads it when the connection is back', async () => {
    const load = vi.fn().mockRejectedValueOnce(Object.assign(new Error('Loading chunk 1 failed'), { name: 'ChunkLoadError' })).mockResolvedValue(Loaded);
    const Panel = lazyPanel<{ name: string }>(load, 'The address search');
    render(<Panel name="Dock" />);
    expect((await screen.findByRole('status')).textContent).toContain('The address search could not load');
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(await screen.findByText('search for Dock')).toBeTruthy();
  });
});
