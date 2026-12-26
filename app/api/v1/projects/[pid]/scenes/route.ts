import { listScenes } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// The project's scenes in order, with who is in each (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('script.scenes', ({ client, principal, params }, { pid }) => listScenes(client, principal, pid, params));
