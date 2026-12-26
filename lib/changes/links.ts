// The Changes page's words for links (BACKLOG 3.88, slice 6). A provenance link reads as what it says about the two things; any other
// link, or one whose row or an end of it the reader cannot see, reads generically. Labels are read live under the reader's access and
// passed in; nothing is stored in the event log. Pure.

import type { ChangeLine } from './projection';

const WORDS: Record<string, string> = {
  derived_from: 'as coming from',
  informed_by: 'as informed by',
  constrained_by: 'as limited by',
  released_as: 'as released in',
};

/**
 * The sentence after the person's name: "marked Scene 12 as coming from A kitchen at night". `link` is the live row with both labels,
 * or null when the link was removed, its row is gone, or an end is hidden from the reader.
 */
export function linkWords(verb: ChangeLine['verb'], link: { kind: string; from: string | null; to: string | null } | null): string {
  if (verb === 'removed' || !link || !link.from || !link.to) return verb === 'removed' ? 'removed a link' : 'added a link';
  const how = WORDS[link.kind];
  return how ? `marked ${link.from} ${how} ${link.to}` : `linked ${link.from} to ${link.to}`;
}

/** An added thing that came from the spark field's Promote: "added {label} from a spark". */
export function isFromSpark(line: Pick<ChangeLine, 'verb' | 'surface' | 'thing'>): boolean {
  return line.verb === 'added' && line.surface === 'sparks' && (line.thing.table === 'project_items' || line.thing.table === 'media');
}
