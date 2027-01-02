import type { NextRequest } from 'next/server';
import { submitSandbox, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Submit a sandbox for review, or apply it where the caller may write it all (BACKLOG 3.88, slice 12).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.submit', (c) => sandboxProject(c, sid), async (client, principal) => ({
    body: await submitSandbox(client, principal, sid, await readJsonBody(req)),
  }));
}
