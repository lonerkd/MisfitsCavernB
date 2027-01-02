import { describe, it, expect } from 'vitest';
import { broadcastPreview, broadcastMessage } from './broadcast';

describe('broadcast', () => {
  it('squeezes the body to one line and cuts it where the notification does', () => {
    const p = broadcastPreview({ title: 'Maintenance', body: 'Line one\n\n  line   two ' + 'x'.repeat(400) });
    expect(p.body.startsWith('Line one line two ')).toBe(true);
    expect(p.body.length).toBe(280);
  });

  it('names how many accounts will be notified and what they will see', () => {
    const m = broadcastMessage({ kind: 'update', title: 'New: Mood boards', body: 'Boards are live.' }, 1200);
    expect(m).toContain('all 1,200 accounts');
    expect(m).toContain('“New: Mood boards” — Boards are live.');
  });

  it('says so for an incident, and for a single account', () => {
    expect(broadcastMessage({ kind: 'incident', title: 'Down', body: '' }, 1)).toContain('An incident notifies all 1 account,');
  });

  it('still names everyone when the count could not be read', () => {
    expect(broadcastMessage({ kind: 'update', title: 'T', body: 'b' }, null)).toContain('every account');
  });

  it('follows who may see the post: a narrower post notifies nobody and never claims to reach everyone', () => {
    const m = broadcastMessage({ kind: 'update', title: 'Staff only', body: 'b', viewer: 'admins' }, 1200);
    expect(m).toBe('Who can see it: Admins only. It sends no notification.');
    expect(m).not.toContain('1,200');
    expect(broadcastMessage({ kind: 'update', title: 'T', body: 'b', viewer: 'everyone' }, 3)).toContain('all 3 accounts');
  });
});
