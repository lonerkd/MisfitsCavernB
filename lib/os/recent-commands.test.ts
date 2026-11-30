// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RECENT_LIMIT, readRecent, rememberCommand, withRecent } from './recent-commands';

beforeEach(() => localStorage.clear());

describe('recent commands', () => {
  it('keeps the newest first, once each, up to the limit', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'b']) rememberCommand(id);
    expect(readRecent()).toEqual(['b', 'f', 'e', 'd', 'c']);
    expect(readRecent()).toHaveLength(RECENT_LIMIT);
  });
  it('never remembers sign out or a one-off search result', () => {
    for (const id of ['act-signout', 'hit-scene-1', 'kb-0']) rememberCommand(id);
    expect(readRecent()).toEqual([]);
  });
  it('reads nothing from a broken or blocked store', () => {
    localStorage.setItem('mc_recent_commands', '{nope');
    expect(readRecent()).toEqual([]);
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => rememberCommand('a')).not.toThrow();
    set.mockRestore();
  });
  it('puts the recent ones on top without repeating them, and drops ones that no longer exist', () => {
    const all = ['a', 'b', 'c'].map((id) => ({ id, group: 'Navigate' }));
    expect(withRecent(all, ['c', 'gone', 'a']).map((x) => `${x.group}:${x.id}`)).toEqual(['Recent:c', 'Recent:a', 'Navigate:b']);
  });
});
