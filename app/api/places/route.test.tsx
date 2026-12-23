import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const userId = vi.hoisted(() => ({ value: 'u1' as string | null }));
vi.mock('@/lib/google/server', () => ({
  session: async () => ({ userId: userId.value, finish: (r: Response) => r }),
}));

import { GET } from './route';

const req = (q: string) => new NextRequest(`http://localhost/api/places?q=${encodeURIComponent(q)}`);

describe('GET /api/places', () => {
  beforeEach(() => {
    userId.value = 'u1';
    delete process.env.GEOAPIFY_API_KEY;
  });

  it('answers 401 when signed out', async () => {
    userId.value = null;
    expect((await GET(req('Toronto'))).status).toBe(401);
  });

  it('answers 503 with a plain message when no provider key is set', async () => {
    const res = await GET(req('Toronto'));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/isn’t set up/);
  });

  it('answers 400 for a query that is too short once a key is set', async () => {
    process.env.GEOAPIFY_API_KEY = 'test-key';
    expect((await GET(req('x'))).status).toBe(400);
  });

  it('answers 429 once one person has searched too often in a minute', async () => {
    userId.value = 'u-burst';
    for (let i = 0; i < 30; i++) expect((await GET(req('Toronto'))).status).toBe(503);
    expect((await GET(req('Toronto'))).status).toBe(429);
  });
});
