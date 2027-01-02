import { getWritable } from '@/lib/api/handlers/registry';
import { apiRoute } from '@/lib/api/route';

// What the caller may change on this project through a sandbox (BACKLOG 3.88 slice 14b).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('registry.get', ({ client, principal, params }, { pid }) => getWritable(client, principal, pid, params));
