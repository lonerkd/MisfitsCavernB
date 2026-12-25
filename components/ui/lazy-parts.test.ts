import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// BACKLOG 4.13: a part loaded on demand goes through `lazyPanel`, so it cannot take its page down when first opened offline.
const sources = ['app', 'components', 'lib'].flatMap((dir) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => join(dir, f)));

describe('parts loaded on demand', () => {
  it('none use next/dynamic or React.lazy, which throw when the code cannot be fetched', () => {
    expect(sources.length).toBeGreaterThan(100);
    expect(sources.filter((f) => /from 'next\/dynamic'|\bReact\.lazy\(|[^.\w]lazy\(\(\)/.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
