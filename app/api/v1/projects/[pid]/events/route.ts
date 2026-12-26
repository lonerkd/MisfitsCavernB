import { listEvents } from '@/lib/api/handlers/events';
import { apiRoute } from '@/lib/api/route';

// The project event log for its shapers (BACKLOG 3.88, slice 3). People only, under their own session; see
// lib/api/handlers/events.ts for the two modes and .cavern-intelligence/tools-and-access.md "The product API (v1)".
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute<{ pid: string }>('events', ({ client, principal, params }, { pid }) => listEvents(client, principal, pid, params));
