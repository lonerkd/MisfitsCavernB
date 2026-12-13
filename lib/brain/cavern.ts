// The project brain's picture (Project Brain B3): the needs-read drawn as
// the project's cavern — one room per domain the brain reads, lit where
// work is flowing, marked where a need blocks, dark where the read never
// reached (a domain nobody loaded is not a domain at peace). Pure, like
// the read and the ranking, so every surface that draws the cavern — the
// hub today — computes the same rooms from the same read. The map is the
// project's state, not the viewer's task list: a room is marked when the
// project has a need there, whoever can fix it; what the viewer should do
// next is the ranking's answer (rank.ts), shown beside the map.

import type { Place } from '../os/progress';
import type { NeedDomain, ProjectNeed, ProjectNeedsInput } from './needs';
import { rankNeeds } from './rank';

export type CavernRoomState =
  /** The read reached this room and found nothing blocking. */
  | 'flowing'
  /** The read reached this room and a need blocks there. */
  | 'blocked'
  /** The read never reached this room — no claim either way. */
  | 'unlit';

export interface CavernRoom {
  domain: NeedDomain;
  label: string;
  state: CavernRoomState;
  /** The room's needs, ranked (most unblocking first). Empty unless blocked. */
  needs: ProjectNeed[];
  /** The need that marks the room — the first thing to fix there. */
  top: ProjectNeed | null;
  /** Where the room lives, when it has no need to send you to. */
  home: Place;
}

/** The rooms, in the order the cavern is walked. */
export const CAVERN_ROOMS: Array<{ domain: NeedDomain; label: string; home: Place }> = [
  { domain: 'scenes', label: 'Scenes', home: { kind: 'studio', tab: 'production', view: 'readiness' } },
  { domain: 'casting', label: 'Casting', home: { kind: 'studio', tab: 'production', view: 'cast' } },
  { domain: 'paperwork', label: 'Paperwork', home: { kind: 'studio', tab: 'production', view: 'paperwork' } },
  { domain: 'budget', label: 'Budget', home: { kind: 'studio', tab: 'production', view: 'money' } },
  { domain: 'brief', label: 'Brief', home: { kind: 'hub', anchor: 'brief' } },
  { domain: 'guide', label: 'Guide', home: { kind: 'hub', anchor: 'guide' } },
  { domain: 'staffing', label: 'Staffing', home: { kind: 'studio', tab: 'production', view: 'crew' } },
];

/**
 * Which domains a read actually covered. Scenes are the read's base — it
 * always walks them. Every other domain speaks only when its data was
 * assembled: no candidates loaded means casting was never read, not that
 * casting is done. A room the read never reached stays dark rather than
 * glow with a peace nobody verified.
 */
export function domainsRead(input: ProjectNeedsInput): ReadonlySet<NeedDomain> {
  const read = new Set<NeedDomain>(['scenes']);
  if (input.candidates !== undefined) read.add('casting');
  if (input.paperwork !== undefined) read.add('paperwork');
  if (input.budget !== undefined) read.add('budget');
  if (input.brief !== undefined) read.add('brief');
  if (input.guide != null) read.add('guide');
  if (input.staffing !== undefined) read.add('staffing');
  return read;
}

/** The cavern from a read: its needs grouped into rooms, each room lit, marked or dark. */
export function cavernRooms(
  needs: readonly ProjectNeed[],
  read: ReadonlySet<NeedDomain>,
): CavernRoom[] {
  return CAVERN_ROOMS.map(({ domain, label, home }) => {
    const mine = rankNeeds(needs.filter((n) => n.domain === domain));
    // A need is itself proof the read reached the room, whatever the set says.
    const state: CavernRoomState = mine.length > 0 ? 'blocked' : read.has(domain) ? 'flowing' : 'unlit';
    return { domain, label, home, needs: mine, top: mine[0] ?? null, state };
  });
}
