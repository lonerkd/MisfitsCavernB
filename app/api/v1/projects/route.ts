import { listProjects } from '@/lib/api/handlers/projects';
import { apiRoute } from '@/lib/api/route';

// The projects a person can open (BACKLOG 3.88, slice 8).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute('projects.list', ({ client, principal, params }) => listProjects(client, principal, params));
