// Which Discord messages the bot copies into the Lounge, and as what text.
// Pure functions, tested in relay.test.mjs; bot.mjs does the network.

const DEFAULT = 0;
const REPLY = 19;

/**
 * Copy a message only when a person (not a bot, not a webhook, so never the
 * Lounge's own mirror) typed it in a server channel the Cavern is linked to.
 */
export function shouldRelay(message, linkedChannels) {
  if (!message || typeof message !== 'object') return false;
  if (!message.guild_id || !message.channel_id || !linkedChannels.has(message.channel_id)) return false;
  if (message.webhook_id || message.author?.bot || message.author?.system) return false;
  if (message.type !== DEFAULT && message.type !== REPLY) return false;
  return relayText(message).length > 0;
}

/** The message as plain Lounge text: mentions as names, custom emoji by name, attachments named (their links expire). */
export function relayText(message) {
  const people = new Map((message.mentions ?? []).map((u) => [u.id, u.global_name || u.username || 'someone']));
  let text = String(message.content ?? '')
    .replace(/<@!?(\d{5,25})>/g, (_, id) => `@${people.get(id) ?? 'someone'}`)
    .replace(/<@&\d{5,25}>/g, '@role')
    .replace(/<#\d{5,25}>/g, '#channel')
    .replace(/<a?:(\w{1,32}):\d{5,25}>/g, ':$1:')
    .trim();
  const files = (message.attachments ?? []).map((a) => a.filename).filter(Boolean);
  if (files.length) text = `${text}${text ? '\n' : ''}(shared in Discord: ${files.join(', ')})`;
  return text.slice(0, 2000);
}

/** The body the site's relay endpoint takes. */
export function relayBody(message) {
  return { discordUserId: message.author.id, discordChannelId: message.channel_id, content: relayText(message) };
}
