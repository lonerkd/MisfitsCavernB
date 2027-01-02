import type { NextRequest } from 'next/server';
import { stageChanges, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Stage changes in a sandbox (BACKLOG 3.88, slice 12): up to 100 a call; nothing reaches the project until it is applied.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.stage', (c) => sandboxProject(c, sid), async (client, principal) => ({
    body: await stageChanges(client, principal, sid, await readJsonBody(req)),
  }));
}
