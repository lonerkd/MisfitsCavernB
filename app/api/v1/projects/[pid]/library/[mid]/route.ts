import { getLibraryItem } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// One Library item, with a five-minute link to its file (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string; mid: string }>('library.get', ({ client, principal, params }, { pid, mid }) => getLibraryItem(client, principal, pid, mid, params));
