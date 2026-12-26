import { getBreakdown } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// The breakdown's categories and elements, without costs (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('breakdown.list', ({ client, principal, params }, { pid }) => getBreakdown(client, principal, pid, params));
