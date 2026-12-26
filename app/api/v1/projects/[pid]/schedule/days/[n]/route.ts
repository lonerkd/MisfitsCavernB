import { getScheduleDay } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// One shoot day: its scenes, places and call (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string; n: string }>('schedule.day', ({ client, principal, params }, { pid, n }) => getScheduleDay(client, principal, pid, n, params));
