import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  CHUNK_RELOAD_KEY,
  CHUNK_RELOAD_MAX,
  CHUNK_RELOAD_WINDOW_MS,
  chunkReloadAllowed,
  isChunkLoadError,
  maybeReloadForChunkError,
  readChunkReloadState,
} from './chunkReload';

describe('isChunkLoadError', () => {
  it('recognises webpack’s chunk failure, exactly as production reported it', () => {
    expect(isChunkLoadError(new Error('Loading chunk 9281 failed. (error: https://misfits-cavern-b.vercel.app/_next/static/chunks/9281.819332d8d5eb3036.js)'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk 118 failed.'))).toBe(true);
  });

  it('recognises the ChunkLoadError name even without webpack’s message', () => {
    const err = new Error('kaboom');
    err.name = 'ChunkLoadError';
    expect(isChunkLoadError(err)).toBe(true);
  });

  it('recognises dynamic-import failures from the other engines', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically matched module: https://x/_next/static/chunks/1.js'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
  });

  it('leaves ordinary errors alone', () => {
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'kind')"))).toBe(false);
    expect(isChunkLoadError(new Error('ResizeObserver loop completed with undelivered notifications.'))).toBe(false);
    expect(isChunkLoadError('Loading chunk 9 failed')).toBe(true); // a bare string still names the failure
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError(42)).toBe(false);
  });
});

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

const CHUNK_ERR = new Error('Loading chunk 9281 failed.');

describe('maybeReloadForChunkError', () => {
  it('does not reload offline, where it would lose typing and could not fetch the new build', () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: 100_000, online: false })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(readChunkReloadState(storage)).toBeNull();
  });

  it('reloads on the first chunk failure and records the spend', () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: 100_000 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(readChunkReloadState(storage)).toEqual({ count: 1, lastAt: 100_000 });
    expect(storage.map.has(CHUNK_RELOAD_KEY)).toBe(true);
  });

  it('refuses a second reload inside the window — that is the loop guard', () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: 0 })).toBe(true);
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: CHUNK_RELOAD_WINDOW_MS - 1 })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('allows another reload after the window, for the next deploy in the same sitting', () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: 0 })).toBe(true);
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: CHUNK_RELOAD_WINDOW_MS + 1 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
    expect(readChunkReloadState(storage)?.count).toBe(2);
  });

  it('stops at the session cap even after the window', () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: JSON.stringify({ count: CHUNK_RELOAD_MAX, lastAt: 0 }) });
    const reload = vi.fn();
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: CHUNK_RELOAD_WINDOW_MS * 10 })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('never reloads for a non-chunk error, and writes nothing', () => {
    const storage = fakeStorage();
    const reload = vi.fn();
    expect(maybeReloadForChunkError(new Error('boom'), { storage, reload, now: 0 })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(storage.map.size).toBe(0);
  });

  it('treats corrupt guard state as a fresh session', () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: 'not json' });
    const reload = vi.fn();
    expect(readChunkReloadState(storage)).toBeNull();
    expect(maybeReloadForChunkError(CHUNK_ERR, { storage, reload, now: 5 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('the healer stays weightless', () => {
  it('does not import the error reporter — every error boundary carries this module, and the reporter pulls the Supabase write path', () => {
    const source = readFileSync(join(process.cwd(), 'lib', 'errors', 'chunkReload.ts'), 'utf8');
    expect(source).not.toContain("from './report'");
    expect(source).not.toContain('from "./report"');
  });
});

describe('chunkReloadAllowed', () => {
  it('is the pure decision the effectful path spends', () => {
    expect(chunkReloadAllowed(null, 0)).toBe(true);
    expect(chunkReloadAllowed({ count: 1, lastAt: 100 }, 100 + CHUNK_RELOAD_WINDOW_MS)).toBe(true);
    expect(chunkReloadAllowed({ count: 1, lastAt: 100 }, 100 + CHUNK_RELOAD_WINDOW_MS - 1)).toBe(false);
    expect(chunkReloadAllowed({ count: CHUNK_RELOAD_MAX, lastAt: 0 }, Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});
