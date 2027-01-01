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
  /** Link the Cavern account a code from Settings › Discord names to this Discord account (each code works once). */
  link: (code: string, discordUserId: string) => Promise<'linked' | 'bad-code' | 'used-code' | 'off' | 'failed'>;
  /** Where a person gets a code: Settings › Discord. */
  settingsUrl: string;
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
      const code = option(i, 'code').trim();
      if (!code) return say(`Get a code in the Cavern (Settings › Discord), then type /link with it here:\n${deps.settingsUrl}`);
      const r = await deps.link(code, who);
      if (r === 'linked') return say('Your Discord account is linked to your Cavern account. /post, /meet and what you type in connected channels now post into the Lounge as you.');
      if (r === 'bad-code') return say(`That code has run out or isn’t right. Get a new one in Settings › Discord:\n${deps.settingsUrl}`);
      if (r === 'used-code') return say(`That code was already used, and each code works only once. Make a new one in Settings › Discord:\n${deps.settingsUrl}`);
      if (r === 'off') return say('Linking isn’t set up on the Cavern yet.');
      return say('The link couldn’t be saved just now. Try again in a moment.');
    }
    case 'post': {
      const text = option(i, 'text').trim();
      if (!text) return say(reasonText('empty'));
      const r = await deps.post(who, where, text);
      if (!r.ok) return say(reasonText(r.reason, r.channelName));
      const note = `\n-# Posted to #${r.channelName} in the Lounge`;
      return say(`${text.slice(0, 2000 - note.length)}${note}`, false);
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
