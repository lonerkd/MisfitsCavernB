import { listScheduleDays } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// A project's shoot days in order (BACKLOG 3.88, slice 17: the Drafts page picks a day from it).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('schedule.days', ({ client, principal, params }, { pid }) => listScheduleDays(client, principal, pid, params));
