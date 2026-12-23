// Rates x days (money slice 2): what the cast and crew cost, from their day rates and the days they work. A person's rate is
// their own (`project_crew.day_rate`); without one, their craft's default (`crafts.default_day_rate`); with neither they are
// UNRATED — their days are counted and named, never priced at a silent zero. Days come from the schedule: a cast member works
// the days the day out of days gives their character(s); everyone else works every shoot day on the board. Pure, so the
// screen previews the labour lines the sync will write, and changing the schedule changes the cost here first.

const n = (v: number | string | null | undefined) => (v == null || v === '' ? 0 : Number(v) || 0);
// Half a cent rounds up, as the database's numeric does (the fringes idiom); the epsilon steps over binary noise.
const cents = (v: number) => Math.sign(v) * Math.round((Math.abs(v) + 1e-9) * 100) / 100;

/** One day-rate multiplication: days x rate, to the cent. Zero days or a zero rate is a real zero. */
export function labourAmount(days: number | string | null | undefined, rate: number | string | null | undefined): number {
  return cents(n(days) * n(rate));
}

/** A person's rate: their own when set, else their craft's default, else null (unrated). A stored 0 is a rate, not a gap. */
export function effectiveDayRate(
  dayRate: number | string | null | undefined,
  craftDefault: number | string | null | undefined,
): { rate: number | null; source: 'person' | 'craft' | null } {
  if (dayRate != null && dayRate !== '') return { rate: n(dayRate), source: 'person' };
  if (craftDefault != null && craftDefault !== '') return { rate: n(craftDefault), source: 'craft' };
  return { rate: null, source: null };
}

export interface LabourPerson {
  userId: string;
  name: string;
  craft: string | null;
  dayRate: number | string | null;
}

export interface LabourRow {
  userId: string;
  name: string;
  craft: string | null;
  /** The days this person works: their characters' day-out-of-days days when they are cast, else every shoot day. */
  days: number;
  /** Of those, the days that came from the day out of days (0 for crew who are not cast). */
  castDays: number;
  /** The rate in force, and where it came from; null rate means unrated. */
  rate: number | null;
  rateSource: 'person' | 'craft' | null;
  /** Days x rate to the cent; null when unrated (never a silent zero). */
  amount: number | null;
}

export interface LabourPlan {
  rows: LabourRow[];
  /** The priced labour: the sum of the rated rows. Unrated days are not in here. */
  total: number;
  /** People who work days but have no rate anywhere, with the days they would be paid for. */
  unrated: Array<{ name: string; days: number }>;
  unratedDays: number;
}

export function labourPlan(input: {
  /** The people to price (the caller passes the confirmed cast and crew). */
  people: LabourPerson[];
  /** Craft name -> the craft's default day rate (null when the craft has none). */
  craftDefaults: ReadonlyMap<string, number | null>;
  /** Who plays whom: a character's name to the crew user who plays them. */
  castings: ReadonlyArray<{ characterName: string; crewUserId: string }>;
  /** The day out of days: per character name, the days they work. */
  dood: ReadonlyArray<{ name: string; worked: number }>;
  /** Shoot days on the board (days with at least one scene): the days crew who are not cast work. */
  shootDays: number;
}): LabourPlan {
  const doodDays = new Map(input.dood.map((d) => [d.name, d.worked]));
  const castDaysByUser = new Map<string, number>();
  const castUsers = new Set<string>();
  for (const c of input.castings) {
    castUsers.add(c.crewUserId);
    castDaysByUser.set(c.crewUserId, (castDaysByUser.get(c.crewUserId) ?? 0) + (doodDays.get(c.characterName) ?? 0));
  }
  const rows = input.people.map((p) => {
    const castDays = castDaysByUser.get(p.userId) ?? 0;
    const days = castUsers.has(p.userId) ? castDays : Math.max(0, input.shootDays);
    const { rate, source } = effectiveDayRate(p.dayRate, p.craft ? input.craftDefaults.get(p.craft) ?? null : null);
    return {
      userId: p.userId, name: p.name, craft: p.craft, days, castDays,
      rate, rateSource: source,
      amount: rate == null ? null : labourAmount(days, rate),
    };
  });
  rows.sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1) || a.name.localeCompare(b.name));
  const unrated = rows.filter((r) => r.amount == null && r.days > 0).map((r) => ({ name: r.name, days: r.days }));
  return {
    rows,
    total: cents(rows.reduce((s, r) => s + (r.amount ?? 0), 0)),
    unrated,
    unratedDays: unrated.reduce((s, r) => s + r.days, 0),
  };
}
