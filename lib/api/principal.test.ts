import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import { principalFrom } from './principal';
import { requireScope } from './scopes';

const headers = (h: Record<string, string>) => new Headers(h);

describe('who is asking', () => {
  it('a bearer header is refused before anything else, even with a session', () => {
    const err = (() => { try { principalFrom(headers({ Authorization: 'Bearer abc' }), 'u1'); } catch (e) { return e as ApiError; } })();
    expect(err).toBeInstanceOf(ApiError);
    expect(err!.status).toBe(401);
    expect(err!.details).toEqual({ reason: 'tokens_not_enabled' });
  });

  it('no session is 401 no_session', () => {
    expect(() => principalFrom(headers({}), null)).toThrow(ApiError);
    try { principalFrom(headers({}), null); } catch (e) { expect((e as ApiError).details).toEqual({ reason: 'no_session' }); }
  });

  it('a signed-in person is a person principal and passes every scope', () => {
    const p = principalFrom(headers({}), 'u1');
    expect(p).toEqual({ kind: 'person', userId: 'u1' });
    expect(() => requireScope(p, 'events.list')).not.toThrow();
  });

  it('anything else is refused with missing_scope', () => {
    try { requireScope({ kind: 'agent' }, 'events.list'); expect.unreachable(); } catch (e) {
      expect((e as ApiError).status).toBe(403);
      expect((e as ApiError).details).toEqual({ reason: 'missing_scope', scope: 'events.read' });
    }
  });
});
