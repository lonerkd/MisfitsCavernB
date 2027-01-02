import type { NextRequest } from 'next/server';
import { rebaseSandbox, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest } from '@/lib/api/request';

// Bring a sandbox up to date with the project (BACKLOG 3.88, slice 11's rebase): nothing in it reaches the project.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.rebase', (c) => sandboxProject(c, sid), async (client, principal) => ({ body: await rebaseSandbox(client, principal, sid) }));
}
