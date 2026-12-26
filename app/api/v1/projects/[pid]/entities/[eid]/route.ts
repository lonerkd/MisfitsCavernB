import { getEntity } from '@/lib/api/handlers/entities';
import { apiRoute } from '@/lib/api/route';

// One thing, its row and its links (BACKLOG 3.88, slice 8).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string; eid: string }>('entities.get', ({ client, principal, params }, { pid, eid }) => getEntity(client, principal, pid, eid, params));
