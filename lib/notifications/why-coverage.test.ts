import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { whyThis } from './why';

// Every kind the app itself sends has an explanation under "Why this?". A new kind added without one fails here.
const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  if (statSync(p).isDirectory()) return walk(p);
  return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [p] : [];
});

const sent = new Set<string>();
for (const file of ['app', 'components', 'lib'].flatMap(walk)) {
  const src = readFileSync(file, 'utf8');
  // notify(who, { type: '…' }) and the direct inserts into the table.
  for (const m of src.matchAll(/(?:\bnotify\(|from\('notifications'\)\.insert\()[\s\S]{0,200}?\btype: '([a-z_]+)'/g)) sent.add(m[1]);
}

describe('"Why this?" covers every kind the app sends', () => {
  it('finds the senders', () => {
    expect([...sent]).toEqual(expect.arrayContaining(['reply', 'mention', 'task', 'casting', 'crew', 'application']));
  });
  it.each([...sent])('%s', (type) => {
    expect(whyThis(type)).not.toContain('This is a "');
  });
});
