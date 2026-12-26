import { getScript } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// One script with its text and a revision hash (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string; sid: string }>('script.get', ({ client, principal, params }, { pid, sid }) => getScript(client, principal, pid, sid, params));
