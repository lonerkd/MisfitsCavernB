import type { NextRequest } from 'next/server';
import { removeItem, setItemState } from '@/lib/api/handlers/intake';
import { apiRequest, readJsonBody } from '@/lib/api/request';

// One intake item (BACKLOG 3.87 + 3.88, slices 2c and 4). DELETE takes it back: 204 when one of the caller's own rows went,
// 404 otherwise (never theirs, never there, or already gone: one answer, so nothing leaks). PATCH dismisses it or restores
// it to kept, and answers with the item.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ pid: string; id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { pid, id } = await ctx.params;
  return apiRequest(req, 'intake.state', pid, async (client, principal) => ({
    body: await setItemState(client, principal, pid, id, await readJsonBody(req)),
  }));
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { pid, id } = await ctx.params;
  return apiRequest(req, 'intake.remove', pid, async (client, principal) => {
    await removeItem(client, principal, pid, id);
    return { status: 204 };
  });
}
