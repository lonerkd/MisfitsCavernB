// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { keepProject, pagesToKeep, readKept, forgetKept, KEPT_EVENT, type KeepDeps } from './keep';
import { loadSnapshot } from '@/lib/studio/onset-offline';

vi.mock('@/lib/scriptos/storage', () => ({ keepProjectScripts: vi.fn() }));

const NOW = new Date('2026-12-05T10:00:00Z');
const deps = (over: Partial<KeepDeps> = {}): KeepDeps => ({
  keepScripts: async () => ['s1', 's2'],
  readDay: async () => ({ sheets: [{ id: 'cs1', shoot_day: 1 }], calls: [], log: [], scenes: [{ id: 'sc1' }], shots: [] }),
  keepPages: async (paths) => ({ kept: paths.length, failed: 0 }),
  now: () => NOW,
  userId: 'u1',
  ...over,
});

beforeEach(() => localStorage.clear());

describe('keeping a project offline', () => {
  it('names the project page, the Studio, On set, the editor and each script', () => {
    expect(pagesToKeep('p1', ['a b'])).toEqual(['/projects/p1', '/studio', '/studio?tab=production&view=onset', '/editor', '/editor?script=a%20b']);
  });

  it('keeps the scripts, the shoot day as On set’s copy and the pages, and records it', async () => {
    const pages = vi.fn(async (paths: string[]) => ({ kept: paths.length, failed: 0 }));
    const heard = vi.fn();
    window.addEventListener(KEPT_EVENT, heard);
    const r = await keepProject('p1', deps({ keepPages: pages }));
    expect(r).toEqual({ savedAt: NOW.toISOString(), scripts: 2, pages: 6, pagesFailed: 0, filesFailed: 0, day: true });
    expect(pages.mock.calls[0][0]).toContain('/editor?script=s2');
    expect(loadSnapshot('u1:p1')?.sheets).toEqual([{ id: 'cs1', shoot_day: 1 }]);
    expect(readKept('p1', 'u1')).toEqual(r);
    expect(readKept('p1', 'u2')).toBeNull(); // another account on this device has kept nothing
    expect(heard).toHaveBeenCalled();
    forgetKept('p1', 'u1');
    expect(readKept('p1', 'u1')).toBeNull();
    expect(loadSnapshot('u1:p1')).toBeNull(); // the day copy goes with it
  });

  it('keeps the scripts when the day and the pages cannot be, and says so', async () => {
    const r = await keepProject('p1', deps({
      readDay: async () => { throw new Error('offline'); },
      keepPages: async () => { throw new Error('no worker'); },
    }));
    expect(r).toMatchObject({ scripts: 2, pages: 0, pagesFailed: 6, day: false });
    expect(loadSnapshot('u1:p1')).toBeNull();
  });

  it('does not overwrite On set’s copy for a project with no call sheets', async () => {
    const r = await keepProject('p1', deps({ readDay: async () => ({ sheets: [], calls: [], log: [], scenes: [], shots: [] }) }));
    expect(r.day).toBe(false);
    expect(loadSnapshot('u1:p1')).toBeNull();
  });

  it('fails when the scripts cannot be read, and records nothing', async () => {
    await expect(keepProject('p1', deps({ keepScripts: async () => { throw new Error('denied'); } }))).rejects.toThrow('denied');
    expect(readKept('p1', 'u1')).toBeNull();
  });
});
