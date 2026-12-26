import { listEntities } from '@/lib/api/handlers/entities';
import { apiRoute } from '@/lib/api/route';

// The project's things (BACKLOG 3.88, slice 8).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('entities.list', ({ client, principal, params }, { pid }) => listEntities(client, principal, pid, params));
