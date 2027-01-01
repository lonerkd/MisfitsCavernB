import { NextRequest, NextResponse, after } from 'next/server';
import { verifyDiscordRequest } from '@/lib/discord/verify';
import { handleInteraction, type Interaction } from '@/lib/discord/interactions';
import { postFromDiscord, resolveFromDiscord } from '@/lib/discord/lounge';
import { linkSecret, readLinkCode } from '@/lib/discord/link-code';
import { accessFor, ACCESS_MESSAGE, adminClient } from '@/lib/google/server';
import { createMeetLink } from '@/lib/google/routeKit';
import { checkRateLimit } from '@/lib/util/api-rate-limit';

export const runtime = 'nodejs';

// Discord's slash commands land here (the "Interactions Endpoint URL" in the
// Discord developer portal). Discord signs every request; anything that does
// not verify is refused before it is read.
export async function POST(req: NextRequest) {
  const body = await req.text();
  if (!verifyDiscordRequest(process.env.DISCORD_PUBLIC_KEY, req.headers.get('x-signature-ed25519'), req.headers.get('x-signature-timestamp'), body)) {
    return new NextResponse('Bad signature', { status: 401 });
  }
  // A signed request is good for five minutes, so an old one replayed is refused.
  const sent = Number(req.headers.get('x-signature-timestamp')) * 1000;
  if (!Number.isFinite(sent) || Math.abs(Date.now() - sent) > 5 * 60_000) return new NextResponse('Stale request', { status: 401 });
  let interaction: Interaction;
  try { interaction = JSON.parse(body) as Interaction; } catch { return new NextResponse('Bad request', { status: 400 }); }

  const admin = adminClient();
  if (interaction.type !== 1) {
    const who = interaction.member?.user?.id ?? interaction.user?.id;
    if (!who) return NextResponse.json({ type: 4, data: { content: 'Discord didn’t say who you are, so nothing was done.', flags: 64 } });
    if (!checkRateLimit(who, { maxRequests: 20, windowMs: 60_000, scope: 'discord-interaction' }).allowed) {
      return NextResponse.json({ type: 4, data: { content: 'Too many commands just now. Try again in a minute.', flags: 64 } });
    }
    if (!admin) return NextResponse.json({ type: 4, data: { content: 'The Cavern isn’t set up to answer Discord yet.', flags: 64 } });
  }

  const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/+$/, '');
  const editOriginal = async (content: string) => {
    // Only ever Discord's own API, for this interaction: the ids are checked for shape before they go in the address.
    const app = interaction.application_id ?? '';
    const tok = interaction.token ?? '';
    if (!/^[0-9]{5,25}$/.test(app) || !/^[A-Za-z0-9._-]{20,600}$/.test(tok)) return;
    if (process.env.DISCORD_APPLICATION_ID && process.env.DISCORD_APPLICATION_ID !== app) return;
    await fetch(new URL(`/api/v10/webhooks/${encodeURIComponent(app)}/${encodeURIComponent(tok)}/messages/@original`, 'https://discord.com'), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content.slice(0, 2000), allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined);
  };

  const answer = await handleInteraction(interaction, {
    post: (u, c, t) => postFromDiscord(admin!, u, c, t),
    resolve: (u, c) => resolveFromDiscord(admin!, u, c),
    settingsUrl: `${origin}/settings/discord`,
    link: async (code, discordUserId) => {
      const secret = linkSecret();
      if (!secret) return 'off';
      const grant = readLinkCode(code, secret);
      if (!grant) return 'bad-code';
      const { error } = await admin!.rpc('discord_link_account_once', { p_user: grant.userId, p_discord_user: discordUserId, p_code_id: grant.codeId });
      if (!error) return 'linked';
      return /already been used/i.test(error.message) ? 'used-code' : 'failed';
    },
    startMeet: async (userId) => {
      try {
        const a = await accessFor(admin!, userId, 'meet');
        if (!a.ok) {
          const m = ACCESS_MESSAGE[a.reason].error;
          return { ok: false, error: a.reason === 'not-configured' ? m : `${m} In the Cavern: Settings › Google.` };
        }
        const link = await createMeetLink(a.token);
        return link ? { ok: true, link } : { ok: false, error: 'Google couldn’t make a Meet link. Try again.' };
      } catch {
        return { ok: false, error: ACCESS_MESSAGE.failed.error };
      }
    },
    editOriginal,
  });
  if (answer.later) after(answer.later);
  return NextResponse.json(answer.response);
}
