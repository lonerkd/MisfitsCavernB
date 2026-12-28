# The Cavern's Discord bot

Two-way Discord (migration `20261228010000`, `.cavern-intelligence/lounge-and-audio.md`):

- **Out to Discord** (built before): a Lounge channel's messages go to its Discord channel through the webhook a channel manager sets in the Lounge (Manage channel › Discord bridge).
- **Slash commands** (on the site, free, no host): `/post`, `/meet` and `/link code:…`, answered by `app/api/discord/interactions` on Vercel.
- **Back into the Lounge** (this folder): an always-on process that listens to the Discord Gateway and sends what linked people type in a connected Discord channel to `app/api/discord/relay`, which posts it into the Lounge as them.

Vercel cannot hold the Gateway's always-open connection, so the bot runs somewhere else. It needs nothing installed: Node 22 and the four files here.

## What it does and does not copy

Copied: a message a person types in a Discord channel whose Lounge channel has the webhook set, when that person has linked their Discord account. Mentions become names, custom emoji their `:name:`, files are named (their Discord links expire).

Not copied: bots and webhooks (so the Lounge's own mirror never comes back), people who have not linked an account, Discord channels with no Lounge channel, edits and deletes. The site decides who may post where; the bot only forwards. It holds the bot token and the relay secret, and no database key.

## Setting it up

In the [Discord developer portal](https://discord.com/developers/applications), on the Cavern's application:

1. **Bot › Reset Token.** Copy the new token once; it goes only on the bot's host, never in Vercel, the repo or a chat. Turn on **Message Content Intent** on the same page.
2. **General Information:** copy the **Application ID** and the **Public Key**.
3. In Vercel (project settings › Environment Variables, Production): `DISCORD_PUBLIC_KEY` = the public key, and `DISCORD_RELAY_SECRET` = a long random string (40+ characters, for example from a password manager's generator). Redeploy.
4. Back in the portal, **General Information › Interactions Endpoint URL:** `https://misfitscavern.com/api/discord/interactions`. Discord checks it when you save; it only passes once step 3 is live.
5. **Installation** (or OAuth2 › URL Generator): scopes `bot` and `applications.commands`; permissions View Channels, Send Messages, Read Message History. Open the link and add the bot to the server.
6. On the host, set `DISCORD_BOT_TOKEN`, `DISCORD_APPLICATION_ID`, `DISCORD_RELAY_SECRET` (the same string as in Vercel) and `CAVERN_URL=https://misfitscavern.com`, then run `node bot.mjs`. Its first act is to register the three slash commands. (`node bot.mjs --commands` registers them and exits, for using the commands before the bot is hosted.)

Each person links once: Settings › Discord in the Cavern gives a code, and they type `/link code:…` in the server (a Discord sign-in to the Cavern links itself). A Lounge channel is connected by its webhook as before; the site learns the Discord channel from the webhook, so there is nothing else to set.

## Hosting

Any always-on host that runs Node 22 or a container works. Build the container from the repository root with `docker build -f scripts/discord-bot/Dockerfile scripts/discord-bot`. The process uses a few megabytes of memory and almost no CPU. Choosing and paying for the host is the owner's call (BACKLOG, owner list: Discord).
