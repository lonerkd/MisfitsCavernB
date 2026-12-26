// The signed-in person behind a route handler request, with a Supabase client acting as them (RLS applies), from the
// session cookie. Session cookies the auth check refreshed must reach the browser: pass every response through `finish`.
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { NextRequest, NextResponse } from 'next/server';
import type { Database } from '@/lib/supabase/database.types';

export interface RouteSession {
  userId: string | null;
  client: SupabaseClient<Database> | null;
  finish<T extends NextResponse>(res: T): T;
}

/**
 * `requestId`, when given, goes to the database as `x-cavern-request`, so the event log names the API request behind a
 * change (internal.current_request). The surface comes from the caller's own `x-cavern-surface` header.
 */
export async function routeSession(req: NextRequest, opts: { requestId?: string } = {}): Promise<RouteSession> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const pending: { name: string; value: string; options: CookieOptions }[] = [];
  const finish = <T extends NextResponse>(res: T): T => { pending.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); return res; };
  if (!url || !anon) return { userId: null, client: null, finish };
  const surface = req.headers.get('x-cavern-surface');
  const headers: Record<string, string> = {};
  if (surface) headers['x-cavern-surface'] = surface;
  if (opts.requestId) headers['x-cavern-request'] = opts.requestId;
  const client = createServerClient<Database>(url, anon, {
    cookies: { getAll: () => req.cookies.getAll(), setAll: (list) => { pending.push(...list); } },
    ...(Object.keys(headers).length ? { global: { headers } } : {}),
  });
  const { data } = await client.auth.getUser();
  return { userId: data.user?.id ?? null, client, finish };
}
