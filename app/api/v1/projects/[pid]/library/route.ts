import { listLibrary } from '@/lib/api/handlers/tools';
import { apiRoute } from '@/lib/api/route';

// The project's Library (BACKLOG 3.88, slice 8b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('library.list', ({ client, principal, params }, { pid }) => listLibrary(client, principal, pid, params));
