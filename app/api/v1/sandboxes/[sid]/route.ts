import type { NextRequest } from 'next/server';
import { getSandbox } from '@/lib/api/handlers/sandboxes';
import { apiRequest } from '@/lib/api/request';

// One sandbox and its changes (BACKLOG 3.88, slice 12). Not found for anyone who may not read it.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.get', null, async (client, principal) => ({ body: await getSandbox(client, principal, sid) }));
}
