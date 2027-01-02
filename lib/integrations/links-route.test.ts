import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

let userId: string | null = 'u1';
vi.mock('@/lib/google/server', () => ({ session: async () => ({ userId, finish: <T,>(r: T) => r }) }));
vi.mock('@/lib/integrations/link-details', () => ({ linkDetails: async () => ({ type: 'none' }) }));
vi.mock('@/lib/integrations/safe-fetch', () => ({ fetchPublicPage: async () => null }));

import { GET } from '@/app/api/links/route';

const call = (ip: string) => GET(new NextRequest('http://localhost/api/links?url=https://example.com', { headers: { 'x-forwarded-for': ip } }));

describe('GET /api/links limit', () => {
  beforeEach(() => { userId = 'u1'; });

  it('counts per person: one person past 30 is refused, another on the same address is not', async () => {
    userId = 'per-person-a';
    for (let i = 0; i < 30; i++) expect((await call('9.9.9.9')).status).toBe(200);
    expect((await call('9.9.9.9')).status).toBe(429);
    userId = 'per-person-b';
    expect((await call('9.9.9.9')).status).toBe(200);
  });

  it('one person cannot get more by changing address', async () => {
    userId = 'per-person-c';
    for (let i = 0; i < 30; i++) expect((await call(`1.1.1.${i}`)).status).toBe(200);
    expect((await call('2.2.2.2')).status).toBe(429);
  });

  it('refuses a signed-out caller and spends nothing', async () => {
    userId = null;
    expect((await call('3.3.3.3')).status).toBe(401);
  });
});
