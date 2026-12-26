// One change line as a sentence for the Changes page (build pack slice 3, 3.3): "Sam changed the heading of 12. INT.
// KITCHEN", "Sam added Pilot", "The Cavern removed a scene". Pure, so the wording is pinned by tests.
import type { ChangeLine } from './projection';

function list(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

export function who(line: ChangeLine): string {
  if (line.actor.kind === 'cavern') return 'The Cavern';
  if (line.actor.kind === 'agent') return line.actor.name ?? 'An agent';
  return line.actor.name ?? 'Someone';
}

export function sentence(line: ChangeLine): string {
  const name = who(line);
  const thing = line.thing.label?.trim() || `a ${line.thing.kindWord}`;
  if (line.verb === 'added') return `${name} added ${thing}`;
  if (line.verb === 'removed') return `${name} removed ${thing}`;
  if (!line.fields.length) return `${name} changed ${thing}`;
  return `${name} changed the ${list(line.fields.slice(0, 4))}${line.fields.length > 4 ? ' and more' : ''} of ${thing}`;
}

/** "Today", "Yesterday", or the date, for a line's day (YYYY-MM-DD in the viewer's zone). */
export function dayHeading(day: string, today: string, yesterday: string): string {
  if (day === today) return 'Today';
  if (day === yesterday) return 'Yesterday';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
