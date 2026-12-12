// The stripboard proposal (D-3): a first board, computed from the index.
//
// buildBoard only groups scenes by shoot days a human already assigned, so
// an imported script sits on one placeholder day and everything downstream
// — the DOOD, call sheets, the budget's labour — waits on hand-scheduling
// (the dispersal audit, Dec 4, 2026). This computes the proposal a 1st AD
// would start from: scenes ordered location-major (a location's scenes
// shoot together, day work before night work), then packed into days of a
// capacity in eighths. A day may run into the night, but day work never
// follows a night block inside one day — that's a new call. Small
// locations share a day: with 122 locations in THE USEFUL DEAD, one
// location per day would propose 138 days where this packing proposes a
// sane board. It is a suggestion, never a write: approving it is what
// assigns the real shoot days.

import { eighthsOf } from './shoot-days';
import { stripKind, type StripScene } from './stripboard';
import { placeLabel, placeName } from './locations';

export interface ProposedDay {
  /** 1-based, in shooting order. */
  day: number;
  sceneIds: string[];
  /** The day's locations, distinct, in shooting order. More than one is a company move. */
  locations: string[];
  eighths: number;
  /** The day runs into night work. */
  night: boolean;
  /** Over capacity — one scene longer than a whole day, kept whole. */
  over: boolean;
}

/** A standard indie day: seven pages. */
export const DEFAULT_DAY_CAPACITY_EIGHTHS = 56;

// Grouped by place, not room: a house's kitchen and bedroom shoot on the same days.
const locationKey = (s: StripScene) => placeName(s.location);
const locationLabel = (s: StripScene) => placeLabel(s.location);

export function proposeBoard(scenes: StripScene[], capacityEighths: number = DEFAULT_DAY_CAPACITY_EIGHTHS): ProposedDay[] {
  const ordered = [...scenes].sort((a, b) => a.scene_number - b.scene_number);
  // Location groups in first-appearance order; day work before night work inside each.
  const groups = new Map<string, StripScene[]>();
  for (const s of ordered) {
    const key = locationKey(s);
    const g = groups.get(key) ?? [];
    g.push(s);
    groups.set(key, g);
  }
  const stream: StripScene[] = [];
  for (const g of groups.values()) {
    stream.push(...g.filter((s) => !stripKind(s).endsWith('night')));
    stream.push(...g.filter((s) => stripKind(s).endsWith('night')));
  }
  const days: ProposedDay[] = [];
  let current: ProposedDay | null = null;
  let currentEndsNight = false;
  for (const s of stream) {
    const night = stripKind(s).endsWith('night');
    const e = eighthsOf(s.est_duration);
    // A new day when this one is full, or when day work would follow a
    // night block — the night was the end of that call.
    if (!current || (current.eighths > 0 && current.eighths + e > capacityEighths) || (currentEndsNight && !night)) {
      current = { day: days.length + 1, sceneIds: [], locations: [], eighths: 0, night, over: false };
      days.push(current);
      currentEndsNight = false;
    }
    current.sceneIds.push(s.id);
    current.eighths += e;
    if (night) { current.night = true; currentEndsNight = true; }
    const label = locationLabel(s);
    if (!current.locations.some((l) => placeName(l) === placeName(label))) current.locations.push(label);
    if (current.eighths > capacityEighths) current.over = true;
  }
  return days;
}
