import type { NextRequest } from 'next/server';
import { getProvenance } from '@/lib/api/handlers/provenance';
import { apiRequest } from '@/lib/api/request';

// Where a thing came from (BACKLOG 3.88, slice 5): the chain of derived_from, informed_by, constrained_by and released_as
// links around one thing, kept to what the reader may see. See lib/api/handlers/provenance.ts.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, ctx: { params: Promise<{ pid: string; eid: string }> }) {
  const { pid, eid } = await ctx.params;
  return apiRequest(req, 'provenance.get', pid, async (client, principal) => ({
    body: await getProvenance(client, principal, pid, eid, req.nextUrl.searchParams),
  }));
}
