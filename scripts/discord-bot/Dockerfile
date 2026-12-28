# The Cavern's Discord bot: one small always-on process, no dependencies.
# Build from the repository root: docker build -f scripts/discord-bot/Dockerfile scripts/discord-bot
FROM node:22-alpine
WORKDIR /bot
COPY bot.mjs gateway.mjs relay.mjs commands.json ./
USER node
CMD ["node", "bot.mjs"]
