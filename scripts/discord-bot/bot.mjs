#!/usr/bin/env node
// The Cavern's always-on Discord bot: copies what people type in a Discord
// channel that is connected to a Lounge channel into the Lounge, as their
// linked Cavern account. The site does all the deciding (who is linked, who
// may post where); this process only listens and forwards. It holds the bot
// token and the relay secret, and no database key.
//
//   DISCORD_BOT_TOKEN       the bot's token (Discord developer portal › Bot)
//   DISCORD_APPLICATION_ID  the application's id (General Information)
//   DISCORD_RELAY_SECRET    the same long random string as on the site
//   CAVERN_URL              the site, e.g. https://misfitscavern.com
//
// node scripts/discord-bot/bot.mjs          run it
// node scripts/discord-bot/bot.mjs --commands   only register the slash commands, then exit
import { readFileSync } from 'node:fs';
import { connectGateway, registerCommands } from './gateway.mjs';
import { relayBody, shouldRelay } from './relay.mjs';

const commands = JSON.parse(readFileSync(new URL('./commands.json', import.meta.url), 'utf8'));
const env = (name) => {
  const v = process.env[name]?.trim();
  if (!v) { console.error(`${name} is not set.`); process.exit(2); }
  return v;
};

const token = env('DISCORD_BOT_TOKEN');
const applicationId = env('DISCORD_APPLICATION_ID');
console.log(`Registered ${await registerCommands({ token, applicationId, commands })} slash commands.`);
if (process.argv.includes('--commands')) process.exit(0);

const secret = env('DISCORD_RELAY_SECRET');
const site = env('CAVERN_URL').replace(/\/+$/, '');
const relayUrl = `${site}/api/discord/relay`;
const headers = { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' };

// Which Discord channels are connected to the Lounge: asked every five minutes, so nothing else is sent.
let linked = new Set();
async function refreshLinked() {
  try {
    const res = await fetch(relayUrl, { headers, signal: AbortSignal.timeout(10_000) });
    if (res.ok) linked = new Set((await res.json()).channels ?? []);
    else console.error(`The site would not list connected channels (${res.status}).`);
  } catch (e) {
    console.error('Could not reach the site:', e.message);
  }
}
await refreshLinked();
setInterval(refreshLinked, 5 * 60_000);

// One message at a time, in order, with one retry when the site is briefly down.
let queue = Promise.resolve();
const forward = (message) => {
  queue = queue.then(async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(relayUrl, { method: 'POST', headers, body: JSON.stringify(relayBody(message)), signal: AbortSignal.timeout(10_000) });
        if (res.status < 500) return;
      } catch { /* retry once */ }
      await new Promise((r) => setTimeout(r, 2_000));
    }
    console.error('A message could not be copied into the Lounge.');
  });
};

connectGateway({
  token,
  onReady: (user) => console.log(`Connected to Discord as ${user?.username ?? 'the bot'}; ${linked.size} channel(s) connected to the Lounge.`),
  onMessage: (message) => { if (shouldRelay(message, linked)) forward(message); },
});
