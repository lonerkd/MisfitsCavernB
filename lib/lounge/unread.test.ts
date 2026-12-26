import { describe, it, expect } from 'vitest';
import { insertChangesUnread, type UnreadContext } from './unread';

const ctx: UnreadContext = { me: 'me', openChannelId: 'c1', openPartnerId: null, visible: true };

describe('insertChangesUnread', () => {
  it('my own message never changes my count', () => expect(insertChangesUnread({ sender_id: 'me', channel_uuid: 'c2' }, ctx)).toBe(false));
  it('a message in the channel on screen is marked read as it lands', () => expect(insertChangesUnread({ sender_id: 'x', channel_uuid: 'c1' }, ctx)).toBe(false));
  it('a message in another channel changes it', () => expect(insertChangesUnread({ sender_id: 'x', channel_uuid: 'c2' }, ctx)).toBe(true));
  it('a hidden tab marks nothing read, so the open channel counts too', () => expect(insertChangesUnread({ sender_id: 'x', channel_uuid: 'c1' }, { ...ctx, visible: false })).toBe(true));
  it('a direct message from the person on screen is read; from anyone else it counts', () => {
    const dm = { ...ctx, openChannelId: null, openPartnerId: 'p' };
    expect(insertChangesUnread({ sender_id: 'p', receiver_id: 'me' }, dm)).toBe(false);
    expect(insertChangesUnread({ sender_id: 'q', receiver_id: 'me' }, dm)).toBe(true);
  });
  it('an event with no row reloads', () => expect(insertChangesUnread(null, ctx)).toBe(true));
});
