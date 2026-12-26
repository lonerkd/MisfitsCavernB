import { describe, expect, it } from 'vitest';
import { mergePages, project, type ApiEvent } from './projection';

const sam = { id: 'u-sam', name: 'sam' };
let n = 1000;
const ev = (over: Partial<ApiEvent> & { at: string }): ApiEvent => ({
  id: n--, actor: { user: sam, agent: null }, source: 'ui', surface: 'web', table: 'scenes', row_id: 'r1',
  op: 'update', cols: ['heading'], label: '12. INT. KITCHEN', sandbox_id: null, ...over,
});
const tz = { timeZone: 'America/Edmonton' };

describe('the change projection', () => {
  it('groups updates by the same actor to the same row within 60 seconds', () => {
    const lines = project([
      ev({ at: '2026-12-26T18:01:50Z', cols: ['synopsis'] }),
      ev({ at: '2026-12-26T18:01:10Z', cols: ['heading'] }),
      ev({ at: '2026-12-26T18:00:20Z', cols: ['heading', 'scene_number'] }),
    ], tz);
    expect(lines).toHaveLength(1);
    expect(lines[0].verb).toBe('changed');
    expect(lines[0].fields).toEqual(['synopsis', 'heading', 'number']);
    expect(lines[0].events).toHaveLength(3);
  });

  it('starts a new line after a gap over 60 seconds or another person', () => {
    const lines = project([
      ev({ at: '2026-12-26T18:05:00Z' }),
      ev({ at: '2026-12-26T18:03:00Z' }),
      ev({ at: '2026-12-26T18:02:30Z', actor: { user: { id: 'u-jo', name: 'jordan' }, agent: null } }),
    ], tz);
    expect(lines).toHaveLength(3);
  });

  it('an insert followed by quick updates reads as added', () => {
    const lines = project([ev({ at: '2026-12-26T18:00:40Z' }), ev({ at: '2026-12-26T18:00:00Z', op: 'insert', cols: [] })], tz);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ verb: 'added', fields: [] });
  });

  it('a removal is never folded', () => {
    const lines = project([ev({ at: '2026-12-26T18:00:30Z', op: 'delete', cols: [], label: null }), ev({ at: '2026-12-26T18:00:10Z' })], tz);
    expect(lines.map((l) => l.verb)).toEqual(['removed', 'changed']);
  });

  it('a masked actor reads as the Cavern', () => {
    expect(project([ev({ at: '2026-12-26T18:00:00Z', actor: { user: null, agent: null } })], tz)[0].actor).toEqual({ kind: 'cavern', name: 'The Cavern', userId: null, agentId: null });
  });

  it('a missing label falls back to the kind word', () => {
    const [line] = project([ev({ at: '2026-12-26T18:00:00Z', op: 'delete', cols: [], label: null, table: 'media' })], tz);
    expect(line.thing).toMatchObject({ label: null, kindWord: 'file' });
  });

  it('field names are plain words', () => {
    expect(project([ev({ at: '2026-12-26T18:00:00Z', table: 'shoot_days', cols: ['call_time'] })], tz)[0].fields).toEqual(['call time']);
  });

  it('days split in the viewer’s time zone, by the run’s newest event', () => {
    // 05:30 UTC on the 27th is 22:30 on the 26th in Edmonton.
    const lines = project([ev({ at: '2026-12-27T05:30:00Z' }), ev({ at: '2026-12-27T05:29:30Z' })], tz);
    expect(lines).toHaveLength(1);
    expect(lines[0].day).toBe('2026-12-26');
  });

  it('keeps a run’s key when a page boundary cuts it', () => {
    const page1 = [ev({ at: '2026-12-26T18:00:50Z', id: 20 }), ev({ at: '2026-12-26T18:00:30Z', id: 19 })];
    const page2 = [ev({ at: '2026-12-26T18:00:10Z', id: 18 })];
    const first = project(page1, tz);
    const merged = mergePages(page1, page2, tz);
    expect(merged).toHaveLength(1);
    expect(merged[0].key).toBe(first[0].key);
    expect(merged[0].events).toEqual([20, 19, 18]);
  });
});
