import type { NextRequest } from 'next/server';
import { createAgent, listAgents } from '@/lib/api/handlers/agents';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// A person's agents (BACKLOG 3.88, slice 10b): GET lists them with their grants and every scope's label; POST makes one
// and answers its token, the only time it is shown. People only; see lib/api/handlers/agents.ts.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return apiRequest(req, 'agents.list', null, async (client, principal) => ({
    body: await listAgents(client, principal, req.nextUrl.searchParams),
  }));
}

export async function POST(req: NextRequest) {
  return apiRequest(req, 'agents.create', null, async (client, principal) => ({
    status: 201,
    body: await createAgent(client, principal, await readJsonBody(req)),
  }));
}
