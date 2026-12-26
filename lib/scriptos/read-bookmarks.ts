'use client';

// Bookmarks for the table read (BACKLOG 4.14): lines a writer marked to read from again, kept with the script for everyone who
// writes it (script_metadata.read_bookmarks, at most 50). Online only: a bookmark that cannot be saved says so.

import type { Json } from '@/lib/supabase/database.types';
import { readShared, updateShared, type SharedCodec } from './script-shared';

export interface ReadBookmark { line: number; label: string }
export const MAX_BOOKMARKS = 50;

/** Whatever the script holds, cleaned to a short list of lines with labels, in reading order. */
export function toBookmarks(v: Json | null | undefined): ReadBookmark[] {
  if (!Array.isArray(v)) return [];
  const out: ReadBookmark[] = [];
  for (const e of v) {
    if (e && typeof e === 'object' && !Array.isArray(e) && Number.isInteger(e.line) && (e.line as number) >= 0 && typeof e.label === 'string') {
      out.push({ line: e.line as number, label: e.label.slice(0, 60) });
    }
  }
  return out.sort((a, b) => a.line - b.line).slice(0, MAX_BOOKMARKS);
}

/** The list with a bookmark added (one per line: marking a marked line renames it); null when it is full. */
export function withBookmark(list: ReadBookmark[], b: ReadBookmark): ReadBookmark[] | null {
  const rest = list.filter((x) => x.line !== b.line);
  if (rest.length >= MAX_BOOKMARKS) return null;
  return [...rest, { line: b.line, label: b.label.slice(0, 60) }].sort((x, y) => x.line - y.line);
}
export const withoutBookmark = (list: ReadBookmark[], line: number) => list.filter((x) => x.line !== line);

const codec: SharedCodec<ReadBookmark[]> = { fromJson: (v) => (v == null ? null : toBookmarks(v)), toJson: (v) => v as unknown as Json };

export async function loadBookmarks(scriptId: string): Promise<ReadBookmark[]> {
  return toBookmarks(await readShared(scriptId, 'read_bookmarks'));
}
export function addBookmark(scriptId: string, b: ReadBookmark): Promise<ReadBookmark[]> {
  return updateShared(scriptId, 'read_bookmarks', (cur) => {
    const next = withBookmark(cur ?? [], b);
    if (!next) throw new Error(`A script holds ${MAX_BOOKMARKS} bookmarks at most. Remove one first.`);
    return next;
  }, codec);
}
export function removeBookmark(scriptId: string, line: number): Promise<ReadBookmark[]> {
  return updateShared(scriptId, 'read_bookmarks', (cur) => withoutBookmark(cur ?? [], line), codec);
}
