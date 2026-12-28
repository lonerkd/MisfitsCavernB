import type { NextRequest } from 'next/server';
import { projectAgents } from '@/lib/api/handlers/agents';
import { apiRequest } from '@/lib/api/request';

// Every agent on a project, and who may bring one (BACKLOG 3.88, slice 10b): the project's creator only, 404 for anyone
// else. People only; the `agents` flag is checked in the handler (this path shares the projects prefix).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ pid: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { pid } = await ctx.params;
  return apiRequest(req, 'project.agents', pid, async (client, principal) => ({
    body: await projectAgents(client, principal, pid, req.nextUrl.searchParams),
  }));
}
