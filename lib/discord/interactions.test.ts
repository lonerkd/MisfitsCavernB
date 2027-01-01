import { describe, expect, it, vi } from 'vitest';
import { EPHEMERAL, handleInteraction, meetLine, type InteractionDeps, type Interaction } from './interactions';

const ok = { ok: true as const, userId: 'u1', channelId: 'c1', channelName: 'general' };
const deps = (over: Partial<InteractionDeps> = {}): InteractionDeps => ({
  post: vi.fn(async () => ok),
  resolve: vi.fn(async () => ok),
  link: vi.fn(async () => 'linked' as const),
  settingsUrl: 'https://misfitscavern.com/settings/discord',
  startMeet: vi.fn(async () => ({ ok: true as const, link: 'https://meet.google.com/abc-defg-hij' })),
  editOriginal: vi.fn(async () => undefined),
  ...over,
});
const command = (name: string, options?: Interaction['data'] extends infer D ? D extends { options?: infer O } ? O : never : never): Interaction => ({
  type: 2, channel_id: '200001', guild_id: '300001', member: { user: { id: '100001' } }, data: { name, options },
});
const data = (a: { response: Record<string, unknown> }) => a.response.data as { content: string; flags?: number; allowed_mentions: unknown };

describe('handleInteraction', () => {
  it('answers Discord’s ping', async () => {
    expect((await handleInteraction({ type: 1 }, deps())).response).toEqual({ type: 1 });
  });

  it('/link with a code links the Discord account that typed it, and tells only that person', async () => {
    const d = deps();
    const a = await handleInteraction(command('link', [{ name: 'code', value: ' abc ' }]), d);
    expect(d.link).toHaveBeenCalledWith('abc', '100001');
    expect(data(a).flags).toBe(EPHEMERAL);
    expect(data(a).content).toContain('is linked');
  });

  it('/link without a code, or with a bad one, points to Settings › Discord', async () => {
    expect(data(await handleInteraction(command('link'), deps())).content).toContain('https://misfitscavern.com/settings/discord');
    const bad = await handleInteraction(command('link', [{ name: 'code', value: 'x' }]), deps({ link: vi.fn(async () => 'bad-code' as const) }));
    expect(data(bad).content).toContain('run out');
  });

  it('/link says when a code was already used and points to Settings for a new one', async () => {
    const used = await handleInteraction(command('link', [{ name: 'code', value: 'x' }]), deps({ link: vi.fn(async () => 'used-code' as const) }));
    expect(data(used).flags).toBe(EPHEMERAL);
    expect(data(used).content).toContain('already used');
    expect(data(used).content).toContain('https://misfitscavern.com/settings/discord');
  });

  it('/post posts as the person and shows it in Discord, pinging nobody', async () => {
    const d = deps();
    const a = await handleInteraction(command('post', [{ name: 'text', value: ' Wrap at 6 @everyone ' }]), d);
    expect(d.post).toHaveBeenCalledWith('100001', '200001', 'Wrap at 6 @everyone');
    expect(data(a).flags).toBeUndefined();
    expect(data(a).allowed_mentions).toEqual({ parse: [] });
    expect(data(a).content).toContain('Posted to #general in the Lounge');
    const long = await handleInteraction(command('post', [{ name: 'text', value: 'y'.repeat(2000) }]), deps());
    expect(data(long).content).toHaveLength(2000);
    expect(data(long).content).toContain('Posted to #general in the Lounge');
  });

  it('/post tells only the person why it did not post', async () => {
    const a = await handleInteraction(command('post', [{ name: 'text', value: 'hi' }]), deps({ post: vi.fn(async () => ({ ok: false as const, reason: 'not-linked' as const })) }));
    expect(data(a).flags).toBe(EPHEMERAL);
    expect(data(a).content).toContain('/link');
  });

  it('/meet answers at once, then makes the Meet, posts it to the Lounge and shows it in Discord', async () => {
    const d = deps();
    const a = await handleInteraction(command('meet'), d);
    expect(a.response).toEqual({ type: 5 });
    await a.later!();
    expect(d.startMeet).toHaveBeenCalledWith('u1');
    const line = meetLine('general', 'https://meet.google.com/abc-defg-hij');
    expect(d.post).toHaveBeenCalledWith('100001', '200001', line);
    expect(d.editOriginal).toHaveBeenCalledWith(line);
  });

  it('/meet makes no Meet for someone who may not post, and says when Google is not connected', async () => {
    const refused = deps({ resolve: vi.fn(async () => ({ ok: false as const, reason: 'forbidden' as const, channelName: 'leads' })) });
    const a = await handleInteraction(command('meet'), refused);
    expect(a.later).toBeUndefined();
    expect(refused.startMeet).not.toHaveBeenCalled();
    const noGoogle = deps({ startMeet: vi.fn(async () => ({ ok: false as const, error: 'Connect your Google account first.' })) });
    await (await handleInteraction(command('meet'), noGoogle)).later!();
    expect(noGoogle.post).not.toHaveBeenCalled();
    expect(noGoogle.editOriginal).toHaveBeenCalledWith('Connect your Google account first.');
  });

  it('refuses a command with no person and one it does not know', async () => {
    expect(data(await handleInteraction({ type: 2, data: { name: 'post' } }, deps())).flags).toBe(EPHEMERAL);
    expect(data(await handleInteraction(command('dance'), deps())).content).toContain('doesn’t know');
  });
});
