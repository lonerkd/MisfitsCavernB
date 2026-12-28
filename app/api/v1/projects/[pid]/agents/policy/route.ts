import type { NextRequest } from 'next/server';
import { setProjectAgentPolicy } from '@/lib/api/handlers/agents';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Who may bring agents onto a project (BACKLOG 3.88, slice 10b): `{ policy: 'members' | 'owner' | 'off' }`, the creator
// only (404 for anyone else). People only; the `agents` flag is checked in the handler.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ pid: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'project.agents.policy', pid, async (client, principal) => ({
    body: await setProjectAgentPolicy(client, principal, pid, await readJsonBody(req)),
  }));
}
