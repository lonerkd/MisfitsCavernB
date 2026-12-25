import { describe, expect, it } from 'vitest';
import { withContext } from './context-commands';

const c = (id: string, group: string) => ({ id, group });
const all = [c('nav-editor', 'Navigate'), c('nav-studio', 'Navigate'), c('nav-home', 'Navigate'), c('s1', 'Scripts'), c('l1', 'Studio Library'), c('act-signout', 'Account')];
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('context-aware commands', () => {
  it('leaves out the command that opens the page you are on', () => {
    expect(ids(withContext(all, '/editor'))).not.toContain('nav-editor');
    expect(ids(withContext(all, '/editor'))).toContain('nav-studio');
    expect(ids(withContext(all, '/studio/board/3'))).not.toContain('nav-studio');
  });
  it('home counts only for the front page, not for every path', () => {
    expect(ids(withContext(all, '/'))).not.toContain('nav-home');
    expect(ids(withContext(all, '/editor'))).toContain('nav-home');
  });
  it('puts this area\'s group first, but Recent stays above it', () => {
    expect(ids(withContext(all, '/editor'))[0]).toBe('s1');
    const withRecent = [c('nav-studio', 'Recent'), ...all];
    expect(ids(withContext(withRecent, '/editor')).slice(0, 2)).toEqual(['nav-studio', 's1']);
    expect(ids(withContext(all, '/studio'))[0]).toBe('l1');
  });
  it('an unknown page or no page changes nothing', () => {
    expect(withContext(all, '/somewhere')).toEqual(all);
    expect(withContext(all, null)).toBe(all);
  });
});
