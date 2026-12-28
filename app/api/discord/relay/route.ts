import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { postFromDiscord } from '@/lib/discord/lounge';
import { adminClient } from '@/lib/google/server';

export const runtime = 'nodejs';

// The always-on Discord bot (scripts/discord-bot) sends each message from a
// linked Discord channel here, and the site posts it into the Lounge as the
// linked person. Only the bot holds DISCORD_RELAY_SECRET; it holds no
// database key, so the Lounge's rules are applied here, by the database.
const bodySchema = z.object({
  discordUserId: z.string().regex(/^[0-9]{5,25}$/),
  discordChannelId: z.string().regex(/^[0-9]{5,25}$/),
  content: z.string().min(1).max(4000),
});

function authorised(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 32 || !header?.startsWith('Bearer ')) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!authorised(req.headers.get('authorization'), process.env.DISCORD_RELAY_SECRET)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const admin = adminClient();
  if (!admin) return NextResponse.json({ ok: false, error: 'Server not configured' }, { status: 503 });
  let json: unknown;
  try { json = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 }); }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 });
  const { discordUserId, discordChannelId, content } = parsed.data;
  const r = await postFromDiscord(admin, discordUserId, discordChannelId, content);
  return NextResponse.json(r.ok ? { ok: true } : { ok: false, reason: r.reason }, { status: r.ok || r.reason !== 'failed' ? 200 : 502 });
}

/** The Discord channels connected to a Lounge channel, so the bot sends nothing from any other. */
export async function GET(req: NextRequest) {
  if (!authorised(req.headers.get('authorization'), process.env.DISCORD_RELAY_SECRET)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const admin = adminClient();
  if (!admin) return NextResponse.json({ ok: false, error: 'Server not configured' }, { status: 503 });
  const { data, error } = await admin.from('discord_integrations').select('discord_channel_id').not('discord_channel_id', 'is', null);
  if (error) return NextResponse.json({ ok: false, error: 'Read failed' }, { status: 502 });
  return NextResponse.json({ ok: true, channels: [...new Set((data ?? []).map((r) => r.discord_channel_id).filter(Boolean))] });
}
