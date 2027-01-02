import type { NextRequest } from 'next/server';
import { abandonSandbox, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest } from '@/lib/api/request';

// Give a sandbox up (BACKLOG 3.88, slice 12): nothing in it reaches the project.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.abandon', (c) => sandboxProject(c, sid), async (client, principal) => ({ body: await abandonSandbox(client, principal, sid) }));
}
