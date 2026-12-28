import { describe, expect, it } from 'vitest';
import { relayBody, relayText, shouldRelay } from './relay.mjs';

const linked = new Set(['200001']);
const msg = (over = {}) => ({ type: 0, guild_id: '300001', channel_id: '200001', content: 'hello', author: { id: '100001', username: 'sam' }, ...over });

describe('shouldRelay', () => {
  it('copies what a person types in a linked channel', () => {
    expect(shouldRelay(msg(), linked)).toBe(true);
    expect(shouldRelay(msg({ type: 19 }), linked)).toBe(true);
  });

  it('never copies a bot, a webhook (the Lounge mirror itself), a DM, an unlinked channel or a system message', () => {
    expect(shouldRelay(msg({ author: { id: '1', bot: true } }), linked)).toBe(false);
    expect(shouldRelay(msg({ webhook_id: '9' }), linked)).toBe(false);
    expect(shouldRelay(msg({ guild_id: undefined }), linked)).toBe(false);
    expect(shouldRelay(msg({ channel_id: '200002' }), linked)).toBe(false);
    expect(shouldRelay(msg({ type: 7 }), linked)).toBe(false);
    expect(shouldRelay(msg({ content: '   ' }), linked)).toBe(false);
  });
});

describe('relayText', () => {
  it('writes mentions and custom emoji as words, and names files without their links', () => {
    expect(relayText(msg({
      content: 'hey <@100002> and <@!100003> in <#200009> <@&5555555> <:wave:123456789>',
      mentions: [{ id: '100002', username: 'jo', global_name: 'Jordan' }, { id: '100003', username: 'ri' }],
      attachments: [{ filename: 'board.png', url: 'https://cdn.discordapp.com/x' }],
    }))).toBe('hey @Jordan and @ri in #channel @role :wave:\n(shared in Discord: board.png)');
  });

  it('keeps a file-only message and cuts at 2000 characters', () => {
    expect(relayText(msg({ content: '', attachments: [{ filename: 'cut.mov' }] }))).toBe('(shared in Discord: cut.mov)');
    expect(relayText(msg({ content: 'x'.repeat(2500) }))).toHaveLength(2000);
  });
});

describe('relayBody', () => {
  it('names the Discord person and channel, never anything else', () => {
    expect(relayBody(msg())).toEqual({ discordUserId: '100001', discordChannelId: '200001', content: 'hello' });
  });
});

describe('the gateway client', async () => {
  const { gatewayUrl, heartbeatMs } = await import('./gateway.mjs');
  it('connects only to Discord’s own gateway', () => {
    expect(gatewayUrl('wss://gateway-us-east1-b.discord.gg')).toBe('wss://gateway-us-east1-b.discord.gg');
    expect(gatewayUrl('wss://evil.example/x')).toBe('wss://gateway.discord.gg');
    expect(gatewayUrl('https://gateway.discord.gg')).toBe('wss://gateway.discord.gg');
    expect(gatewayUrl(undefined)).toBe('wss://gateway.discord.gg');
  });
  it('keeps the heartbeat between a second and two minutes', () => {
    expect(heartbeatMs(41250)).toBe(41250);
    expect(heartbeatMs(1e12)).toBe(120000);
    expect(heartbeatMs(-5)).toBe(1000);
    expect(heartbeatMs('x')).toBe(41250);
  });
});
