import type { NextRequest } from 'next/server';
import { revokeAgent } from '@/lib/api/handlers/agents';
import { apiRequest } from '@/lib/api/request';

// Revoke one of the person's agents (BACKLOG 3.88, slice 10b): 204, also when it was already revoked; 404 for an agent
// that is not theirs. People only.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ aid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { aid } = await ctx.params;
  return apiRequest(req, 'agents.revoke', null, async (client, principal) => {
    await revokeAgent(client, principal, aid);
    return { status: 204 };
  });
}
