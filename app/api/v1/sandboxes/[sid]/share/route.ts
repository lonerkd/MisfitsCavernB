import type { NextRequest } from 'next/server';
import { shareSandbox, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Share an open draft with the people who shape the project, or stop (people only) (BACKLOG 3.88, slice 12).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.share', (c) => sandboxProject(c, sid), async (client, principal) => ({
    body: await shareSandbox(client, principal, sid, await readJsonBody(req)),
  }));
}
