import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { linkSecret, makeLinkCode } from '@/lib/discord/link-code';
import { adminClient, session } from '@/lib/google/server';
import { checkRateLimit } from '@/lib/util/api-rate-limit';

export const runtime = 'nodejs';

// Two ways a Cavern account gets its Discord link, both for the signed-in
// person only:
//   { action: 'code' }    a 15-minute code for Settings › Discord, which the
//                         person types into /link in Discord (Discord vouches
//                         for who typed it; app/api/discord/interactions links).
//   { action: 'sign-in' } the Discord account they signed in with, read from
//                         their account on the server, and only when they have
//                         no link yet, so a link they chose is never replaced.
const bodySchema = z.object({ action: z.enum(['code', 'sign-in']) });
const DISCORD_ID = /^[0-9]{5,25}$/;

export async function POST(req: NextRequest) {
  const s = await session(req);
  if (!s.userId) return NextResponse.json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  if (!checkRateLimit(s.userId, { maxRequests: 10, windowMs: 60_000, scope: 'discord-link' }).allowed) {
    return s.finish(NextResponse.json({ ok: false, error: 'Too many tries just now. Try again in a minute.' }, { status: 429 }));
  }
  const admin = adminClient();
  const secret = linkSecret();
  if (!admin || !secret) return s.finish(NextResponse.json({ ok: false, error: 'Discord linking isn’t set up on this site yet.' }, { status: 503 }));
  let json: unknown = {};
  try { json = await req.json(); } catch { /* checked below */ }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return s.finish(NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 }));

  if (parsed.data.action === 'code') {
    return s.finish(NextResponse.json({ ok: true, code: makeLinkCode(s.userId, secret) }));
  }

  const { data: existing, error: readError } = await admin.from('discord_links').select('user_id').eq('user_id', s.userId).maybeSingle();
  if (readError) return s.finish(NextResponse.json({ ok: false, error: 'The link couldn’t be read. Try again.' }, { status: 502 }));
  if (existing) return s.finish(NextResponse.json({ ok: true, linked: true }));
  const { data } = await admin.auth.admin.getUserById(s.userId);
  const ident = data.user?.identities?.find((i) => i.provider === 'discord');
  const d = (ident?.identity_data ?? {}) as { provider_id?: unknown; sub?: unknown };
  const discordUserId = [d.provider_id, d.sub, ident?.id].find((v): v is string => typeof v === 'string' && DISCORD_ID.test(v));
  if (!discordUserId) return s.finish(NextResponse.json({ ok: true, linked: false }));
  // A Discord account already linked to someone else stays theirs: a sign-in never moves it.
  const { data: taken } = await admin.from('discord_links').select('user_id').eq('discord_user_id', discordUserId).maybeSingle();
  if (taken) return s.finish(NextResponse.json({ ok: true, linked: false }));
  const { error } = await admin.rpc('discord_link_account', { p_user: s.userId, p_discord_user: discordUserId });
  if (error) return s.finish(NextResponse.json({ ok: false, error: 'The link couldn’t be saved. Try again.' }, { status: 502 }));
  return s.finish(NextResponse.json({ ok: true, linked: true }));
}
