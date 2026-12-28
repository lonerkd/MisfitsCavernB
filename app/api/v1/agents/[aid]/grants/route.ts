import type { NextRequest } from 'next/server';
import { grantAgent, ungrantAgent } from '@/lib/api/handlers/agents';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// An agent's grants (BACKLOG 3.88, slice 10b): PUT gives it one scope on one project and answers its grants there;
// DELETE ?project=&scope= takes one back (204). People only.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ aid: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { aid } = await ctx.params;
  return apiRequest(req, 'agents.grant', null, async (client, principal) => ({
    body: await grantAgent(client, principal, aid, await readJsonBody(req)),
  }));
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { aid } = await ctx.params;
  return apiRequest(req, 'agents.ungrant', null, async (client, principal) => {
    await ungrantAgent(client, principal, aid, req.nextUrl.searchParams);
    return { status: 204 };
  });
}
