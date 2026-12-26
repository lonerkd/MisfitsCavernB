import { getBudget } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// The budget by category and currency, for budget.read only (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('budget.summary', ({ client, principal, params }, { pid }) => getBudget(client, principal, pid, params));
