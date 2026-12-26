import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { recordBytes, take } from './meter';

const client = (data: unknown, error: unknown = null) => ({ rpc: vi.fn().mockResolvedValue({ data, error }) });
const fail = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as ApiError; } throw new Error('did not throw'); };

describe('the meter, client side', () => {
  it('takes the endpoint’s own weights', async () => {
    const c = client({ allowed: true, reason: null, retry_after: null });
    await take(c as never, 'p1', 'intake.add');
    expect(c.rpc).toHaveBeenCalledWith('api_take', { p_project: 'p1', p_calls: 1, p_bytes: 0, p_writes: 1 });
    await take(c as never, 'p1', 'intake.list');
    expect(c.rpc).toHaveBeenLastCalledWith('api_take', { p_project: 'p1', p_calls: 1, p_bytes: 0, p_writes: 0 });
  });

  it('a minute refusal is a 429 with its retry_after', async () => {
    const e = await fail(take(client({ allowed: false, reason: 'minute', retry_after: 23 }) as never, 'p1', 'intake.add'));
    expect(e.status).toBe(429);
    expect(e.details).toEqual({ reason: 'minute' });
    expect(e.retryAfter).toBe(23);
    expect(e.body().error.message).toBe('Too many requests this minute.');
  });

  it('a day refusal is a 429 too', async () => {
    const e = await fail(take(client({ allowed: false, reason: 'day', retry_after: 3600 }) as never, 'p1', 'intake.list'));
    expect([e.status, e.details.reason, e.retryAfter]).toEqual([429, 'day', 3600]);
  });

  it('paused is a 503', async () => {
    const e = await fail(take(client({ allowed: false, reason: 'paused', retry_after: null }) as never, 'p1', 'intake.add'));
    expect(e.status).toBe(503);
  });

  it('a meter that cannot be read is a 500, never a pass', async () => {
    expect((await fail(take(client(null, { code: 'PGRST202' }) as never, 'p1', 'intake.add'))).status).toBe(500);
    expect((await fail(take(client(null) as never, 'p1', 'intake.add'))).status).toBe(500);
  });

  it('records bytes without calls or writes, and never throws', async () => {
    const c = client({ allowed: true });
    await recordBytes(c as never, 'p1', 1234.4);
    expect(c.rpc).toHaveBeenCalledWith('api_take', { p_project: 'p1', p_calls: 0, p_bytes: 1234, p_writes: 0 });
    const broken = { rpc: vi.fn().mockRejectedValue(new Error('offline')) };
    await expect(recordBytes(broken as never, 'p1', 10)).resolves.toBeUndefined();
    const none = client({});
    await recordBytes(none as never, 'p1', 0);
    expect(none.rpc).not.toHaveBeenCalled();
  });
});
