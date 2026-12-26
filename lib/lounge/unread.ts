// Which message inserts can change the Lounge's unread counts (BACKLOG 3.76). `lounge_unread` is about 43 ms a call and the page asked for it
// on every message anyone could read, including the person's own sends and the conversation they are looking at (which is marked read
// the moment it arrives). Only the rest can change a count, so only the rest reload it.

export interface InsertedMessage { sender_id?: string | null; channel_uuid?: string | null; receiver_id?: string | null }

export interface UnreadContext {
  me: string;
  /** The channel or conversation on screen, and whether the tab is showing (a hidden tab does not mark anything read). */
  openChannelId: string | null;
  openPartnerId: string | null;
  visible: boolean;
}

export function insertChangesUnread(row: InsertedMessage | null | undefined, c: UnreadContext): boolean {
  if (!row) return true; // an event with no row: let the server say
  if (row.sender_id && row.sender_id === c.me) return false; // what I sent is never unread to me
  if (!c.visible) return true;
  if (row.channel_uuid && row.channel_uuid === c.openChannelId) return false; // on screen: marked read as it lands
  if (!row.channel_uuid && row.sender_id && row.sender_id === c.openPartnerId && (!row.receiver_id || row.receiver_id === c.me)) return false;
  return true;
}
