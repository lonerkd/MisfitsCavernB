// The project's numbers in the format's own unit (Brief Slice 5): how many episodes, cuts and things it keeps, and the words and
// minutes those things declare, so a question can ask "more than four episodes" or "over 20 000 words" rather than only script pages.
// Pure; lib/os/facts reads the items.

import type { ProjectContext } from '@/lib/brief/core';

type Row = { kind: string; fields: unknown };
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Field keys that carry minutes. */
const MINUTE_KEYS = ['minutes', 'runtime_minutes', 'par_minutes'];

export function unitFacts(items: ReadonlyArray<Row>): Pick<ProjectContext, 'units' | 'episodes' | 'cuts' | 'words' | 'minutes'> {
  let words = 0;
  let minutes = 0;
  for (const i of items) {
    const f = (i.fields && typeof i.fields === 'object' ? i.fields : {}) as Record<string, unknown>;
    words += num(f.words);
    for (const k of MINUTE_KEYS) minutes += num(f[k]);
  }
  return {
    units: items.length,
    episodes: items.filter((i) => i.kind === 'episode').length,
    cuts: items.filter((i) => i.kind === 'cut').length,
    words, minutes,
  };
}
