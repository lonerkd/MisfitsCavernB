import type { NextRequest } from 'next/server';
import { listSandboxes, openSandbox } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// A project's sandboxes (BACKLOG 3.88, slice 12): GET lists the ones the caller may read, POST opens one. See
// lib/api/handlers/sandboxes.ts.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ pid: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'sandboxes.list', pid, async (client, principal) => ({
    body: await listSandboxes(client, principal, pid, req.nextUrl.searchParams),
  }));
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'sandboxes.open', pid, async (client, principal) => ({
    status: 201,
    body: await openSandbox(client, principal, pid, await readJsonBody(req)),
  }));
}
