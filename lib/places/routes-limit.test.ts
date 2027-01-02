import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

let userId: string | null = 'u';
vi.mock('@/lib/google/server', () => ({ session: async () => ({ userId, finish: <T,>(r: T) => r }) }));
vi.mock('@/lib/places/about', async (orig) => ({ ...(await orig<typeof import('@/lib/places/about')>()), aboutPlace: async () => ({ photos: [], details: null }) }));
vi.mock('@/lib/places/nearest', async (orig) => ({ ...(await orig<typeof import('@/lib/places/nearest')>()), nearestHelp: async () => ({ hospital: null, police: null }) }));

import { GET as about } from '@/app/api/places/about/route';
import { GET as nearest } from '@/app/api/places/nearest/route';

// The place lookups count per signed-in person, not per address: office-mates do not share a limit, and changing address buys nothing.
type Handler = (req: NextRequest) => Promise<Response>;
const call = (h: Handler, ip: string) => h(new NextRequest('http://localhost/api/places/x?lat=51.04&lng=-114.07', { headers: { 'x-forwarded-for': ip } }));

describe.each([
  ['about', about, 30],
  ['nearest', nearest, 10],
] as const)('places/%s limit', (name, handler, max) => {
  beforeEach(() => { userId = null; });

  it('counts per person, so another person on the same address is not held back', async () => {
    userId = `${name}-a`;
    for (let i = 0; i < max; i++) expect((await call(handler, '9.9.9.9')).status).toBe(200);
    expect((await call(handler, '9.9.9.9')).status).toBe(429);
    userId = `${name}-b`;
    expect((await call(handler, '9.9.9.9')).status).toBe(200);
  });

  it('one person cannot get more by changing address', async () => {
    userId = `${name}-c`;
    for (let i = 0; i < max; i++) expect((await call(handler, `1.1.1.${i}`)).status).toBe(200);
    expect((await call(handler, '2.2.2.2')).status).toBe(429);
  });

  it('turns a signed-out caller away before counting', async () => {
    userId = null;
    expect((await call(handler, '3.3.3.3')).status).toBe(401);
  });
});
