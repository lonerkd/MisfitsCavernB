import type { NextRequest } from 'next/server';
import { unstageChange, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest } from '@/lib/api/request';

// Take one staged change back out of a sandbox (BACKLOG 3.88, slice 12): 204.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string; cid: string }> };

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { sid, cid } = await ctx.params;
  return apiRequest(req, 'sandbox.unstage', (c) => sandboxProject(c, sid), async (client, principal) => {
    await unstageChange(client, principal, sid, cid);
    return { status: 204 };
  });
}
