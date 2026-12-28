import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/lib/supabase/database.types';
import { learnDiscordChannel } from '@/lib/discord/lounge';
import { adminClient } from '@/lib/google/server';
import { checkRateLimit } from '@/lib/util/api-rate-limit';

export const runtime = 'nodejs';

// After a channel manager saves a Discord webhook, the site asks Discord which
// Discord channel it posts into and records it, so messages and commands from
// that Discord channel find their way back to this Lounge channel. Only
// someone who manages the channel may ask (has_discord_webhook answers them alone).
const bodySchema = z.object({ channelId: z.string().uuid() });

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const admin = adminClient();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!admin || !url || !anon) return NextResponse.json({ ok: false, error: 'Server not configured' }, { status: 503 });
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  const { data: who } = await admin.auth.getUser(token);
  if (!who.user) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  if (!checkRateLimit(who.user.id, { maxRequests: 10, windowMs: 60_000, scope: 'discord-channel' }).allowed) {
    return NextResponse.json({ ok: false, error: 'Too many requests' }, { status: 429 });
  }
  let json: unknown;
  try { json = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 }); }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 });

  const asUser = createClient<Database>(url, anon, { auth: { autoRefreshToken: false, persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: manages } = await asUser.rpc('has_discord_webhook', { cid: parsed.data.channelId });
  if (manages !== true) return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  return NextResponse.json({ ok: true, learned: await learnDiscordChannel(admin, parsed.data.channelId) });
}
