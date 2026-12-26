import { listItems } from '@/lib/api/handlers/entities';
import { apiRoute } from '@/lib/api/route';

// The project's open-kind items (BACKLOG 3.88, slice 8).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('items.list', ({ client, principal, params }, { pid }) => listItems(client, principal, pid, params));
