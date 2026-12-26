import { getMe } from '@/lib/api/handlers/me';
import { apiRoute } from '@/lib/api/route';

// Who the product API sees (BACKLOG 3.88, slice 8): people only, under their own session.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute('me', ({ client, principal, params }) => getMe(client, principal, params));
