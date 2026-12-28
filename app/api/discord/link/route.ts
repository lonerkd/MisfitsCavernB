import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { linkSecret, readLinkCode } from '@/lib/discord/link-code';
import { adminClient, session } from '@/lib/google/server';
import { checkRateLimit } from '@/lib/util/api-rate-limit';

export const runtime = 'nodejs';

// Links the signed-in person's Cavern account to a Discord account: the one a
// /link code was made for, or, with no code, the Discord account they signed
// in with (read from their account on the server, never from the request).
const bodySchema = z.object({ code: z.string().max(200).optional() });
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
  try { json = await req.json(); } catch { /* no body: link the Discord sign-in */ }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return s.finish(NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 }));

  let discordUserId: string | null = null;
  if (parsed.data.code) {
    discordUserId = readLinkCode(parsed.data.code, secret);
    if (!discordUserId) return s.finish(NextResponse.json({ ok: false, error: 'That link has run out or isn’t right. Type /link in Discord for a new one.' }, { status: 400 }));
  } else {
    const { data } = await admin.auth.admin.getUserById(s.userId);
    const ident = data.user?.identities?.find((i) => i.provider === 'discord');
    const d = (ident?.identity_data ?? {}) as { provider_id?: unknown; sub?: unknown };
    const id = [d.provider_id, d.sub, ident?.id].find((v): v is string => typeof v === 'string' && DISCORD_ID.test(v));
    discordUserId = id ?? null;
    if (!discordUserId) return s.finish(NextResponse.json({ ok: true, linked: false }));
  }
  const { error } = await admin.rpc('discord_link_account', { p_user: s.userId, p_discord_user: discordUserId });
  if (error) return s.finish(NextResponse.json({ ok: false, error: 'The link couldn’t be saved. Try again.' }, { status: 502 }));
  return s.finish(NextResponse.json({ ok: true, linked: true }));
}
