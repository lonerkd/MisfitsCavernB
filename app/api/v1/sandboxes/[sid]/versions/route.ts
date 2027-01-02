import type { NextRequest } from 'next/server';
import { sandboxVersions, sandboxProject } from '@/lib/api/handlers/sandboxes';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Where the named rows stand in the project's log, to stage changes against (BACKLOG 3.88, slice 12).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ sid: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { sid } = await ctx.params;
  return apiRequest(req, 'sandbox.versions', (c) => sandboxProject(c, sid), async (client, principal) => ({
    body: await sandboxVersions(client, principal, sid, await readJsonBody(req)),
  }));
}
