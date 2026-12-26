import { listLinks } from '@/lib/api/handlers/entities';
import { apiRoute } from '@/lib/api/route';

// The links between the project's things (BACKLOG 3.88, slice 8).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('links.list', ({ client, principal, params }, { pid }) => listLinks(client, principal, pid, params));
