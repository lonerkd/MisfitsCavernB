import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, getClientIp } from '@/lib/util/api-rate-limit';
import type { Database } from '@/lib/supabase/database.types';
import { canPostChannel, isSuspended, getChannelWebhookUrl, getUsername } from '@/lib/supabase/discord';
import { discordNotifyBodySchema, discordWebhookUrlSchema, parseJsonBody } from '@/lib/validation';
import { discordIdsFrom } from '@/lib/discord/lounge';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function POST(req: NextRequest) {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return NextResponse.json({ ok: false, error: 'Server not configured' }, { status: 500 });
  }

  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(ip, { maxRequests: 30, windowMs: 60_000, scope: 'discord-notify' });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many requests' },
      { status: 429, headers: { 'X-RateLimit-Reset': rateLimit.resetAt.toString() } },
    );
  }

  const authHeader = req.headers.get('authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  const user = userData?.user;
  if (authError || !user) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const parsed = await parseJsonBody(req, discordNotifyBodySchema);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  }
  const { channelId, content } = parsed.data;

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!anonKey) {
    return NextResponse.json({ ok: false, error: 'Server not configured' }, { status: 500 });
  }

  const supabaseAsUser = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    anonKey,
    {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    }
  );
  if ((await isSuspended(supabaseAdmin, user.id)) || !(await canPostChannel(supabaseAsUser, channelId))) {
    return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  }

  const webhookUrl = await getChannelWebhookUrl(supabaseAdmin, channelId);
  if (!webhookUrl) return NextResponse.json({ ok: true, bridged: false });

  // Re-validate the stored URL before fetching it. Rows are written through
  // /api/discord/test, but a direct insert (or a future writer) must not be able
  // to turn this route into an SSRF probe against an arbitrary URL.
  const storedUrl = discordWebhookUrlSchema.safeParse(webhookUrl);
  if (!storedUrl.success) return NextResponse.json({ ok: true, bridged: false });

  const senderName = (await getUsername(supabaseAdmin, user.id)) || 'The Cavern';

  try {
    // wait=true: Discord answers with the message it posted, which names the
    // Discord channel, so messages typed there can find their way back here.
    const discordRes = await fetch(`${storedUrl.data}?wait=true`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: senderName.slice(0, 80),
        content: content.slice(0, 2000),
        allowed_mentions: { parse: [] },
      }),
    });

    if (!discordRes.ok) console.error('Discord webhook post failed:', discordRes.status);
    else {
      const ids = discordIdsFrom(await discordRes.json().catch(() => null));
      if (ids) {
        // Only fills a gap: a known channel is left alone (the update matches no row).
        await Promise.resolve(supabaseAdmin.from('discord_integrations')
          .update({ discord_channel_id: ids.channelId, discord_guild_id: ids.guildId })
          .eq('channel_id', channelId).is('discord_channel_id', null)).catch(() => undefined);
      }
    }
    return NextResponse.json({ ok: true, bridged: discordRes.ok });
  } catch (err) {
    console.error('Discord webhook post error:', err);
    return NextResponse.json({ ok: true, bridged: false });
  }
}
