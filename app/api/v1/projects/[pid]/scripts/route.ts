import { listScripts } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// The project's scripts (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('scripts.list', ({ client, principal, params }, { pid }) => listScripts(client, principal, pid, params));
