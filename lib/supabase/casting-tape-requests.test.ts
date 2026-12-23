import { describe, it, expect, vi, beforeEach } from 'vitest';

const rpc = vi.fn();
vi.mock('./client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), from: vi.fn() } }));

import { tapeRequestUrl, submitTape, getTapeRequest } from './casting';

beforeEach(() => rpc.mockReset());

describe('self-tape request links', () => {
  it('the link is the suite\'s own page for the token, however the origin is written', () => {
    expect(tapeRequestUrl('abc', 'https://cavern.test')).toBe('https://cavern.test/cast/abc');
    expect(tapeRequestUrl('abc', 'https://cavern.test/')).toBe('https://cavern.test/cast/abc');
  });
  it('a tape that is not a web link is refused before any round trip', async () => {
    await expect(submitTape('t'.repeat(64), { name: 'Ana', url: 'javascript:alert(1)' })).rejects.toThrow(/web link/);
    await expect(submitTape('t'.repeat(64), { name: 'Ana', url: '  ' })).rejects.toThrow(/Paste the link/);
    expect(rpc).not.toHaveBeenCalled();
  });
  it('a bare address gets https, and the database\'s own sentence reaches the person', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    await submitTape('t'.repeat(64), { name: 'Ana', url: 'vimeo.com/9', note: 'hi' });
    expect(rpc).toHaveBeenCalledWith('submit_casting_tape', { p_token: 't'.repeat(64), p_name: 'Ana', p_url: 'https://vimeo.com/9', p_note: 'hi' });
    rpc.mockResolvedValueOnce({ error: { code: 'P0001', message: 'This link is not open any more' } });
    await expect(submitTape('t'.repeat(64), { name: 'Ana', url: 'https://vimeo.com/9' })).rejects.toThrow('This link is not open any more');
  });
  it('an unknown link is null, not an error; a real failure is thrown', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await getTapeRequest('x'.repeat(64))).toBeNull();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(getTapeRequest('x'.repeat(64))).rejects.toMatchObject({ message: 'boom' });
  });
});
