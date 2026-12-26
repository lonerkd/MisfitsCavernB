import type { NextRequest } from 'next/server';
import { removeItem } from '@/lib/api/handlers/intake';
import { apiRequest } from '@/lib/api/request';

// Take one intake item back (BACKLOG 3.87 + 3.88, slice 2c): 204 when one of the caller's own rows went, 404 otherwise
// (never theirs, never there, or already gone: one answer, so nothing leaks).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ pid: string; id: string }> }) {
  const { pid, id } = await ctx.params;
  return apiRequest(req, 'intake.remove', pid, async (client, principal) => {
    await removeItem(client, principal, pid, id);
    return { status: 204 };
  });
}
