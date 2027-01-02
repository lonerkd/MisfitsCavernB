import type { NextRequest } from 'next/server';
import { decideSandbox, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Apply or turn down a sandbox in review (people who shape the project) (BACKLOG 3.88, slice 12).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.decide', (c) => sandboxProject(c, sid), async (client, principal) => ({
    body: await decideSandbox(client, principal, sid, await readJsonBody(req)),
  }));
}
