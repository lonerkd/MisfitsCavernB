import type { NextRequest } from 'next/server';
import { quickChange } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// A person's one-press change to a project (BACKLOG 3.88, slice 12): staged in a sandbox named quick and applied at
// once; a conflict answers 409 and leaves the sandbox open with its marks. People only.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ pid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'changes.quick', pid, async (client, principal) => ({
    body: await quickChange(client, principal, pid, await readJsonBody(req)),
  }));
}
