import { NextRequest, NextResponse, after } from 'next/server';
import { verifyDiscordRequest } from '@/lib/discord/verify';
import { handleInteraction, type Interaction } from '@/lib/discord/interactions';
import { postFromDiscord, resolveFromDiscord } from '@/lib/discord/lounge';
import { linkSecret, makeLinkCode } from '@/lib/discord/link-code';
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
  let interaction: Interaction;
  try { interaction = JSON.parse(body) as Interaction; } catch { return new NextResponse('Bad request', { status: 400 }); }

  const admin = adminClient();
  if (interaction.type !== 1) {
    const who = interaction.member?.user?.id ?? interaction.user?.id ?? 'unknown';
    if (!checkRateLimit(who, { maxRequests: 20, windowMs: 60_000, scope: 'discord-interaction' }).allowed) {
      return NextResponse.json({ type: 4, data: { content: 'Too many commands just now. Try again in a minute.', flags: 64 } });
    }
    if (!admin) return NextResponse.json({ type: 4, data: { content: 'The Cavern isn’t set up to answer Discord yet.', flags: 64 } });
  }

  const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/+$/, '');
  const editOriginal = async (content: string) => {
    if (!interaction.application_id || !interaction.token) return;
    await fetch(`https://discord.com/api/v10/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content.slice(0, 2000), allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined);
  };

  const answer = await handleInteraction(interaction, {
    post: (u, c, t) => postFromDiscord(admin!, u, c, t),
    resolve: (u, c) => resolveFromDiscord(admin!, u, c),
    linkUrl: (u) => {
      const secret = linkSecret();
      return secret ? `${origin}/settings/discord?code=${encodeURIComponent(makeLinkCode(u, secret))}` : null;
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
