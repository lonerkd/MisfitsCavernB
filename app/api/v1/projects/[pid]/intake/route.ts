import type { NextRequest } from 'next/server';
import { addItems, listItems } from '@/lib/api/handlers/intake';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// A person's intake on one project (BACKLOG 3.87 + 3.88, slice 2c): POST keeps a batch of links and notes once each,
// GET lists what they keep. People only, under their own session; see lib/api/handlers/intake.ts.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ pid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'intake.add', pid, async (client, principal) => ({
    body: await addItems(client, principal, pid, await readJsonBody(req)),
  }));
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'intake.list', pid, async (client, principal) => ({
    body: await listItems(client, principal, pid, req.nextUrl.searchParams),
  }));
}
