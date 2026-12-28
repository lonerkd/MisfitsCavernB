// What the site answers to a Discord slash command (/link, /post, /meet).
// Kept apart from the route so it can be tested without Discord: the route
// verifies the signature, then hands the interaction and its helpers here.
import type { DiscordPostResult } from './lounge';
import { reasonText } from './lounge';

export const EPHEMERAL = 64;
const NO_PINGS = { parse: [] as string[] };

export interface Interaction {
  type: number;
  token?: string;
  application_id?: string;
  channel_id?: string;
  guild_id?: string;
  data?: { name?: string; options?: Array<{ name: string; value?: unknown }> };
  member?: { user?: { id?: string } };
  user?: { id?: string };
}

export interface InteractionDeps {
  post: (discordUserId: string, discordChannelId: string, text: string) => Promise<DiscordPostResult>;
  resolve: (discordUserId: string, discordChannelId: string) => Promise<DiscordPostResult>;
  /** The page that links this Discord account, or null when the site cannot sign link codes. */
  linkUrl: (discordUserId: string) => string | null;
  /** A new Meet link from the person's own Google account. */
  startMeet: (userId: string) => Promise<{ ok: true; link: string } | { ok: false; error: string }>;
  /** Replace the deferred answer in Discord. */
  editOriginal: (content: string) => Promise<void>;
}

export interface Answer { response: Record<string, unknown>; later?: () => Promise<void> }

const say = (content: string, ephemeral = true): Answer => ({
  response: { type: 4, data: { content: content.slice(0, 2000), allowed_mentions: NO_PINGS, ...(ephemeral ? { flags: EPHEMERAL } : {}) } },
});

const option = (i: Interaction, name: string) => {
  const v = i.data?.options?.find((o) => o.name === name)?.value;
  return typeof v === 'string' ? v : '';
};

/** The Lounge line /meet posts; the Lounge shows a Join button for it. */
export const meetLine = (channelName: string, link: string) => `Started a Google Meet for #${channelName}: ${link}`;

export async function handleInteraction(i: Interaction, deps: InteractionDeps): Promise<Answer> {
  if (i.type === 1) return { response: { type: 1 } };
  if (i.type !== 2) return say('That isn’t something the Cavern answers.');
  const who = i.member?.user?.id ?? i.user?.id;
  if (!who) return say('Discord didn’t say who you are, so nothing was done.');
  const where = i.channel_id ?? '';

  switch (i.data?.name) {
    case 'link': {
      const url = deps.linkUrl(who);
      if (!url) return say('Linking isn’t set up on the Cavern yet.');
      return say(`Open this while signed in to the Cavern to link your Discord account. It works for 15 minutes and only for you:\n${url}`);
    }
    case 'post': {
      const text = option(i, 'text').trim();
      if (!text) return say(reasonText('empty'));
      const r = await deps.post(who, where, text);
      if (!r.ok) return say(reasonText(r.reason, r.channelName));
      return say(`${text}\n-# Posted to #${r.channelName} in the Lounge`, false);
    }
    case 'meet': {
      const r = await deps.resolve(who, where);
      if (!r.ok) return say(reasonText(r.reason, r.channelName));
      return {
        response: { type: 5 },
        later: async () => {
          const meet = await deps.startMeet(r.userId);
          if (!meet.ok) { await deps.editOriginal(meet.error); return; }
          const line = meetLine(r.channelName, meet.link);
          const posted = await deps.post(who, where, line);
          await deps.editOriginal(posted.ok ? line : `${line}\n-# It couldn’t be added to the Lounge: ${reasonText(posted.reason, posted.channelName)}`);
        },
      };
    }
    default:
      return say('The Cavern doesn’t know that command.');
  }
}
