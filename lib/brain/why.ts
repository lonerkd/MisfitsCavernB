// "Why this?" for the brain's next-up (Project OS slice 2). A need already
// carries its rule (lib/os/rules/needs), and the rule names what the reader
// looked at, so the answer is read off the rule and the need, never guessed:
// what was read, what it found, why it ranks first, and why it is shown to
// this viewer. Pure, so every surface says the same thing.

import { needRule } from '../os/rules/live';
import type { NeedInput } from '../os/rules/needs';
import type { ProjectNeed } from './needs';

const INPUT_WORDS: Record<NeedInput, string> = {
  scenes: 'the scenes',
  cast: 'the cast list',
  elementsByScene: 'the breakdown',
  candidates: 'the casting candidates',
  paperwork: 'the paperwork',
  signing: 'the signature requests',
  budget: 'the budget',
  brief: 'the brief',
  guide: 'the Guide',
  units: 'the things the project keeps and their fields',
  staffing: 'the brief’s crafts, the crew and the open posts',
};

export interface NeedWhy {
  /** What the brain read, in words ("the scenes and the cast list"). */
  read: string;
  /** What it found. */
  found: string;
  /** Why it is first in the ranking. */
  rank: string;
  /** Why this viewer sees it. */
  audience: string;
}

function list(words: string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

export function whyNeed(need: ProjectNeed, viewer: { isOwner: boolean }, capabilityLabel?: string | null): NeedWhy {
  const rule = need.rule ? needRule(need.rule) : undefined;
  const read = need.read ?? list((rule?.reads ?? []).map((i) => INPUT_WORDS[i]));
  const rank =
    need.unblocks > 0
      ? `It holds up ${need.unblocks} scene${need.unblocks === 1 ? '' : 's'}, more than anything else that is open.`
      : 'Nothing else open holds up more of the schedule.';
  const audience = need.ownerOnly
    ? viewer.isOwner ? 'Only the project owner can do this one, and that is you.' : 'Only the project owner can do this one.'
    : need.capability
      ? `You can act on it because your role can ${capabilityLabel ? capabilityLabel.toLowerCase() : need.capability}.`
      : 'Anyone who can shape the project can act on it.';
  return { read, found: need.detail, rank, audience };
}

/** The reason in one sentence, for a place that has room for a line and not a panel (the island's second pill button). */
export function whyLine(need: ProjectNeed, viewer: { isOwner: boolean }, capabilityLabel?: string | null): string {
  const w = whyNeed(need, viewer, capabilityLabel);
  return `${w.read ? `Read from ${w.read}. ` : ''}${w.found} ${w.rank} ${w.audience}`.replace(/\s+/g, ' ').trim();
}
