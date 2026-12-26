import type { NextRequest } from 'next/server';
import { promoteIntake } from '@/lib/api/handlers/promote';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// Move one of my kept items into the project as a Spark, a Reference or a Note (BACKLOG 3.88, slice 5). People only,
// under their own session; see lib/api/handlers/promote.ts.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, ctx: { params: Promise<{ pid: string; id: string }> }) {
  const { pid, id } = await ctx.params;
  return apiRequest(req, 'intake.promote', pid, async (client, principal) => ({
    body: await promoteIntake(client, principal, pid, id, await readJsonBody(req)),
  }));
}
