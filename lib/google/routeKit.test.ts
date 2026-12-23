import { describe, it, expect, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('./server', () => ({
  session: async () => ({ userId: 'sender', finish: (r: Response) => r }),
  adminClient: () => ({}),
  accessFor: async () => ({ ok: true, token: 't', email: 'e@example.com' }),
  ACCESS_MESSAGE: {},
}));

import { withGoogle } from './routeKit';

describe('withGoogle rate limit', () => {
  it('stops a person sending more than ten mails a minute', async () => {
    const run = vi.fn(async () => NextResponse.json({ ok: true }));
    const req = new NextRequest('http://localhost/api/google/gmail', { method: 'POST' });
    for (let i = 0; i < 10; i++) expect((await withGoogle(req, 'gmail', run)).status).toBe(200);
    expect((await withGoogle(req, 'gmail', run)).status).toBe(429);
    expect(run).toHaveBeenCalledTimes(10);
  });
});
