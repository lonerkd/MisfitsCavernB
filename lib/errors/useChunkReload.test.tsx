// @vitest-environment jsdom
import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const maybeReload = vi.fn((_err: unknown) => true);
vi.mock('./chunkReload', () => ({ maybeReloadForChunkError: (err: unknown) => maybeReload(err) }));

import { useChunkReload } from './useChunkReload';

function Probe({ error }: { error: unknown }) {
  useChunkReload(error);
  return null;
}

describe('useChunkReload', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('hands the caught error to the healer, loaded on demand', async () => {
    const err = new Error('Loading chunk 1 failed');
    render(<Probe error={err} />);
    await waitFor(() => expect(maybeReload).toHaveBeenCalledWith(err));
  });

  it('does nothing when there is no error', async () => {
    render(<Probe error={null} />);
    await new Promise((r) => setTimeout(r, 25));
    expect(maybeReload).not.toHaveBeenCalled();
  });
});
