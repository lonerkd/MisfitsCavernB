import { projectSummary } from '@/lib/api/handlers/projects';
import { apiRoute } from '@/lib/api/route';

// One project's shape: format, kinds, stage, counts (BACKLOG 3.88, slice 8).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('project.summary', ({ client, principal, params }, { pid }) => projectSummary(client, principal, pid, params));
