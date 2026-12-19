// The Cavern is the creative space for any creative, on any part of any
// project; film is its deepest example, not its frame (owner, 2026-12-19;
// plan 2026-12-19-creative-core, stream A). This guard keeps the suite from
// drifting back to speaking only to filmmakers: "filmmaker" and "production
// suite" may appear only in the files below, each a film context, with the
// reason it is one. A file that stops using the words leaves the list too, so
// the list stays the truth.

import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { DESCRIPTION, NAME_AND_TAGLINE, TAGLINE } from './words';

const ROOT = path.resolve(__dirname, '../..');
const WORDS = /filmmaker|production suite/i;

const ALLOWED: Record<string, string> = {
  'app/(suite)/welcome/making.ts': 'the film stages, in a filmmaker’s own words',
  'lib/guides/steps.ts': 'a film guide step (festivals for short films)',
  'lib/credits/core.ts': 'the press kit’s credit heading (credits by pack belong to stream H)',
  'lib/hub/posts.ts': 'the hub’s audience id "filmmakers", stored on posts',
  'components/community/HubFeed.tsx': 'a comment naming that audience id',
  'lib/account/password-strength.ts': 'a list of easily guessed passwords',
  'components/shell/CommandPalette.tsx': 'to change with stream E (search), which owns the palette',
};

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) { if (name !== 'node_modules') files(full, out); continue; }
    if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

describe('the suite speaks to every creative', () => {
  const scanned = [...['app', 'components', 'lib'].flatMap((d) => files(path.join(ROOT, d))), path.join(ROOT, 'README.md')];
  const hits = scanned.map((f) => path.relative(ROOT, f).split(path.sep).join('/')).filter((rel) => WORDS.test(readFileSync(path.join(ROOT, rel), 'utf8')));

  it('says "filmmaker" or "production suite" only in a film context', () => {
    expect(hits.filter((rel) => !(rel in ALLOWED))).toEqual([]);
  });

  it('keeps no file on the list that no longer needs it', () => {
    expect(Object.keys(ALLOWED).filter((rel) => !hits.includes(rel))).toEqual([]);
  });

  it('introduces the Cavern with one line, and that line is not about film alone', () => {
    for (const line of [TAGLINE, NAME_AND_TAGLINE, DESCRIPTION]) expect(line).not.toMatch(WORDS);
    expect(NAME_AND_TAGLINE).toBe('The Cavern: the creative space for every part of any project, the hardest parts included.');
    expect(DESCRIPTION.startsWith(TAGLINE)).toBe(true);
  });
});
