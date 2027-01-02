// Your day (a section of /community): the next days on set, my calls, what's mine to do, and who
// or what is unread in the Lounge — for the person signed in, across their
// projects. RLS limits every read to what they can see.
import { supabase } from './client';
import type { LoungeUnread } from './messages';
import { unackedSheets, withScheduledDays, type DaySheet, type IssuedSheet, type ScheduledDay, type UnackedSheet } from '@/lib/today/owner';

export interface TodaySheet { id: string; project_id: string; shoot_date: string | null; shoot_day: number; general_call: string | null; location_address: string | null; weather: string | null; issued_at: string | null }
export interface TodayTask { id: string; project_id: string; title: string; completed: boolean | null; due_date: string | null }

export interface TodayWork {
  sheets: TodaySheet[];
  /** My call time on each call sheet I'm called on. */
  myCalls: Record<string, string | null>;
  tasks: TodayTask[];
}

/** Upcoming call sheets on these projects (from `fromDay`), my calls, and my open tasks. Throws if any part fails. */
export async function getTodayWork(userId: string, projectIds: string[], fromDay: string): Promise<TodayWork> {
  const none = { data: [], error: null };
  const [sh, calls, tk] = await Promise.all([
    projectIds.length
      ? supabase.from('call_sheets').select('id, project_id, shoot_date, shoot_day, general_call, location_address, weather, issued_at').in('project_id', projectIds).gte('shoot_date', fromDay).order('shoot_date').limit(12)
      : Promise.resolve(none),
    supabase.from('call_sheet_calls').select('call_sheet_id, call_time').eq('crew_user_id', userId),
    projectIds.length
      ? supabase.from('project_tasks').select('id, project_id, title, completed, due_date').eq('assigned_to', userId).eq('completed', false).in('project_id', projectIds).limit(40)
      : Promise.resolve(none),
  ]);
  for (const r of [sh, calls, tk]) if (r.error) throw r.error;
  return {
    sheets: (sh.data ?? []) as TodaySheet[],
    myCalls: Object.fromEntries(((calls.data ?? []) as { call_sheet_id: string; call_time: string | null }[]).map((c) => [c.call_sheet_id, c.call_time])),
    tasks: (tk.data ?? []) as TodayTask[],
  };
}

/** Names for what's unread: each channel's name and project, each person's username. */
export async function nameUnread(un: LoungeUnread): Promise<{
  channels: { id: string; name: string; project_id: string | null }[];
  people: { id: string; username: string }[];
}> {
  const channelIds = Object.keys(un.channels), peopleIds = Object.keys(un.people);
  const none = { data: [], error: null };
  const [ch, ppl] = await Promise.all([
    channelIds.length ? supabase.from('channels').select('id, name, project_id').in('id', channelIds) : Promise.resolve(none),
    peopleIds.length ? supabase.from('profiles').select('id, username').in('id', peopleIds) : Promise.resolve(none),
  ]);
  if (ch.error) throw ch.error;
  if (ppl.error) throw ppl.error;
  return {
    channels: (ch.data ?? []) as { id: string; name: string; project_id: string | null }[],
    people: (ppl.data ?? []) as { id: string; username: string }[],
  };
}

/** What the owner needs to see across their productions: unanswered crew, open tasks, shoot days, unacknowledged call sheets, spend over the plan. Throws if any part fails. */
export async function getOwnerData(projectIds: string[], fromDay: string): Promise<import('@/lib/today/owner').OwnerData> {
  if (!projectIds.length) return { pendingCrew: [], openTasks: [], sheets: [] };
  const failed: string[] = [];
  // The two newer alerts fail on their own: the rest of the flags still show.
  const alone = <T,>(read: Promise<T[]>, name: string) => read.catch((e): T[] => { console.error(`Could not load ${name}:`, e); failed.push(name); return []; });
  // The days ahead are read once and shared by the next-days flags and the acknowledgement check.
  const ahead = shootDaysAhead(projectIds, fromDay);
  // Read now so a failure is not left unhandled while the other reads run; the acknowledgement check sees it through its own catch.
  ahead.catch(() => {});
  const [crew, tasks, sheets, days, unacked, overBudget] = await Promise.all([
    supabase.from('project_crew').select('project_id').in('project_id', projectIds).eq('status', 'pending'),
    supabase.from('project_tasks').select('project_id, due_date').in('project_id', projectIds).eq('completed', false).limit(500),
    supabase.from('call_sheets').select('project_id, shoot_date, shoot_day, issued_at').in('project_id', projectIds).gte('shoot_date', fromDay).order('shoot_date').limit(60),
    ahead.then((d) => nextScheduledDays(d)),
    alone(getUnackedSheets(projectIds, fromDay, ahead), 'call sheet acknowledgements'),
    alone(getOverBudget(projectIds), 'budget alerts'),
  ]);
  for (const r of [crew, tasks, sheets]) if (r.error) throw r.error;
  const dated = days;
  // The call sheets of those days, whatever their own date says: a sheet outside the date window above (or past its row
  // limit) must not make an issued day read as "not issued".
  const dayNumbers = Array.from(new Set(dated.map((d) => d.day_number)));
  const own = dated.length
    ? await supabase.from('call_sheets').select('project_id, shoot_day, issued_at').in('project_id', Array.from(new Set(dated.map((d) => d.project_id)))).in('shoot_day', dayNumbers)
    : { data: [], error: null };
  if (own.error) throw own.error;
  return {
    pendingCrew: (crew.data ?? []) as { project_id: string }[],
    openTasks: (tasks.data ?? []) as { project_id: string; due_date: string | null }[],
    sheets: withScheduledDays(
      (sheets.data ?? []) as { project_id: string; shoot_date: string | null; shoot_day: number; issued_at: string | null }[],
      dated,
      (own.data ?? []) as DaySheet[],
    ),
    unacked,
    overBudget,
    failed,
  };
}

/** Every row of a query, a page at a time: the API returns at most 1000 rows, and a cut-off list would give a wrong sum or count. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < size) return out;
  }
}

/** Ids in groups small enough for one `in.(…)` filter in a request's address. */
const ID_BATCH = 100;
function chunks<T>(list: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += ID_BATCH) out.push(list.slice(i, i + ID_BATCH));
  return out;
}

/**
 * Every shoot day dated from `today` on these projects, in one read for all of them (paged, so a long schedule is never cut off).
 * Home used to ask once per project, twice over (the next days and the acknowledgements), which on an owner of twenty
 * projects was forty requests before anything else could load.
 */
export async function shootDaysAhead(projectIds: string[], today: string): Promise<ScheduledDay[]> {
  if (!projectIds.length) return [];
  const parts = await Promise.all(chunks(projectIds).map((ids) => allRows<ScheduledDay>((a, b) => supabase.from('shoot_days')
    .select('project_id, day_number, shoot_date').in('project_id', ids).gte('shoot_date', today)
    .order('project_id').order('day_number').range(a, b))));
  return parts.flat();
}

/**
 * Issued call sheets from `today` on that confirmed crew have not all acknowledged. Reads only what lies ahead (BACKLOG 3.62):
 * the shoot days dated from today, then the issued sheets for those days or dated from today themselves, so a long
 * production's past days and sheets are never paged to the browser. A sheet's day date wins over its own date, as in
 * `unackedSheets`; the few sheets matched by their own date are checked against their day's row. Every read covers all the
 * projects at once (the days ahead can be passed in when the caller already holds them): a project's own days decide which of
 * its sheets count, so a day number shared by two projects never lets one project's sheet ride on the other's day.
 */
export async function getUnackedSheets(projectIds: string[], today: string, ahead?: Promise<ScheduledDay[]>): Promise<UnackedSheet[]> {
  if (!projectIds.length) return [];
  const aheadDays = await (ahead ?? shootDaysAhead(projectIds, today));
  const aheadOf = new Map<string, Set<number>>();
  for (const d of aheadDays) {
    const set = aheadOf.get(d.project_id) ?? new Set<number>();
    set.add(d.day_number);
    aheadOf.set(d.project_id, set);
  }
  const numbers = Array.from(new Set(aheadDays.map((d) => d.day_number))).sort((a, b) => a - b);
  const found = (await Promise.all(chunks(projectIds).map((ids) => allRows<IssuedSheet>((a, b) => {
    const q = supabase.from('call_sheets').select('id, project_id, shoot_day, shoot_date, version, issued_at').in('project_id', ids).not('issued_at', 'is', null);
    return (numbers.length ? q.or(`shoot_day.in.(${numbers.join(',')}),shoot_date.gte.${today}`) : q.gte('shoot_date', today)).order('id').range(a, b);
  })))).flat();
  const onOwnDay = (s: IssuedSheet) => s.shoot_day != null && !!aheadOf.get(s.project_id)?.has(s.shoot_day);
  const sheets = found.filter((s) => onOwnDay(s) || (s.shoot_date ?? '') >= today);
  if (!sheets.length) return [];
  // A sheet found by its own date may sit on a day the schedule has since dated earlier: read just those days.
  const elsewhere = sheets.filter((s) => !onOwnDay(s) && s.shoot_day != null);
  const otherDays = elsewhere.length
    ? (await allRows<ScheduledDay>((a, b) => supabase.from('shoot_days').select('project_id, day_number, shoot_date')
      .in('project_id', Array.from(new Set(elsewhere.map((s) => s.project_id))))
      .in('day_number', Array.from(new Set(elsewhere.map((s) => s.shoot_day))))
      .order('project_id').order('day_number').range(a, b)))
      .filter((d) => elsewhere.some((s) => s.project_id === d.project_id && s.shoot_day === d.day_number))
    : [];
  const days = [...aheadDays, ...otherDays];
  const dateOf = new Map(days.map((d) => [`${d.project_id}:${d.day_number}`, d.shoot_date]));
  const due = sheets.filter((s) => (dateOf.get(`${s.project_id}:${s.shoot_day}`) ?? s.shoot_date ?? '') >= today);
  if (!due.length) return [];
  const [crew, acks] = await Promise.all([
    allRows<{ project_id: string; user_id: string | null }>((a, b) => supabase.from('project_crew').select('project_id, user_id')
      .in('project_id', Array.from(new Set(due.map((s) => s.project_id)))).eq('status', 'confirmed').order('project_id').order('user_id').range(a, b)),
    Promise.all(chunks(due.map((s) => s.id)).map((ids) => allRows<{ call_sheet_id: string; user_id: string; version: number }>((a, b) => supabase.from('call_sheet_acks')
      .select('call_sheet_id, user_id, version').in('call_sheet_id', ids).order('call_sheet_id').order('user_id').range(a, b)))).then((p) => p.flat()),
  ]);
  return unackedSheets(due, days, crew, acks, today);
}

/** Which of these projects have spent past the plan, added up by the database (`projects_over_budget`, invoker: the caller's RLS decides what counts). Only ever asked about projects the person runs. */
async function getOverBudget(projectIds: string[]): Promise<string[]> {
  if (!projectIds.length) return [];
  const { data, error } = await supabase.rpc('projects_over_budget', { p_projects: projectIds });
  if (error) throw error;
  return (data ?? []) as string[];
}

/**
 * The next few dated shoot days of each project, from the days ahead read once for every project: counted per project, so a
 * production with many days never crowds another's next day out.
 */
export function nextScheduledDays(ahead: ScheduledDay[], per = 3): ScheduledDay[] {
  const byProject = new Map<string, ScheduledDay[]>();
  for (const d of ahead) {
    if (!d.shoot_date) continue;
    const list = byProject.get(d.project_id) ?? [];
    list.push(d);
    byProject.set(d.project_id, list);
  }
  return Array.from(byProject.values()).flatMap((list) => list
    .sort((a, b) => ((a.shoot_date as string) < (b.shoot_date as string) ? -1 : (a.shoot_date as string) > (b.shoot_date as string) ? 1 : a.day_number - b.day_number))
    .slice(0, per));
}

/**
 * The director's day at a glance for one production: its next dated shoot day (today or later), the scenes on it, the shots
 * planned for each, its call sheet and who has acknowledged it (the same count the Studio's issue bar uses: an
 * acknowledgement of the current version). Reads through the person's own access; throws if any part fails.
 */
export async function getDirectorDay(projectId: string, today: string): Promise<import('@/lib/today/director').GlanceInput | null> {
  const days = await supabase.from('shoot_days').select('id, day_number, shoot_date').eq('project_id', projectId).gte('shoot_date', today).order('shoot_date').limit(1);
  if (days.error) throw days.error;
  const found = (days.data ?? [])[0] as { id: string; day_number: number; shoot_date: string | null } | undefined;
  if (!found) return null;
  // The scenes and the sheet are those linked to this day's record (`shoot_day_id`), not those that happen to carry its number.
  const day = { day_number: found.day_number, shoot_date: found.shoot_date };
  const [scenes, sheet, crew] = await Promise.all([
    supabase.from('scenes').select('id, scene_number, title, time_of_day, location, status, scene_characters(characters(name))').eq('project_id', projectId).eq('shoot_day_id', found.id).eq('omitted', false).is('removed_at', null).order('scene_number'),
    supabase.from('call_sheets').select('id, issued_at, version, general_call, location_address, weather').eq('project_id', projectId).eq('shoot_day_id', found.id).maybeSingle(),
    supabase.from('project_crew').select('user_id').eq('project_id', projectId).eq('status', 'confirmed'),
  ]);
  for (const r of [scenes, sheet, crew]) if (r.error) throw r.error;
  const sceneRows = ((scenes.data ?? []) as Array<Omit<import('@/lib/today/director').GlanceScene, 'cast'> & { scene_characters: Array<{ characters: { name: string } | null }> | null }>)
    .map(({ scene_characters, ...s }): import('@/lib/today/director').GlanceScene => ({ ...s, cast: Array.from(new Set((scene_characters ?? []).map((l) => l.characters?.name?.trim().toUpperCase()).filter((n): n is string => !!n))).sort() }));
  const sheetRow = sheet.data as { id: string; issued_at: string | null; version: number; general_call: string | null; location_address: string | null; weather: string | null } | null;
  const [shots, acks] = await Promise.all([
    sceneRows.length ? supabase.from('shots').select('scene_id').eq('project_id', projectId).in('scene_id', sceneRows.map((r) => r.id)) : Promise.resolve({ data: [], error: null }),
    sheetRow?.issued_at ? supabase.from('call_sheet_acks').select('user_id, version').eq('call_sheet_id', sheetRow.id) : Promise.resolve({ data: [], error: null }),
  ]);
  if (shots.error) throw shots.error;
  if (acks.error) throw acks.error;
  const shotsByScene: Record<string, number> = {};
  for (const r of (shots.data ?? []) as { scene_id: string }[]) shotsByScene[r.scene_id] = (shotsByScene[r.scene_id] ?? 0) + 1;
  const confirmed = new Set(((crew.data ?? []) as { user_id: string }[]).map((c) => c.user_id));
  const acked = ((acks.data ?? []) as { user_id: string; version: number }[]).filter((a) => confirmed.has(a.user_id) && a.version === sheetRow?.version).length;
  return {
    today, day, scenes: sceneRows, shotsByScene,
    sheet: sheetRow ? { issued_at: sheetRow.issued_at, general_call: sheetRow.general_call, location_address: sheetRow.location_address, weather: sheetRow.weather } : null,
    crew: confirmed.size, acked,
  };
}

/** The wardrobe and make-up person's input: the next shoot day, and the story's scenes, characters and looks (all through RLS). */
export async function getLookDay(projectId: string, today: string): Promise<import('@/lib/today/looks').LookDayInput | null> {
  const days = await supabase.from('shoot_days').select('id, day_number, shoot_date').eq('project_id', projectId).gte('shoot_date', today).order('shoot_date').limit(1);
  if (days.error) throw days.error;
  const found = (days.data ?? [])[0] as { id: string; day_number: number; shoot_date: string | null } | undefined;
  if (!found) return null;
  const day = { day_number: found.day_number, shoot_date: found.shoot_date };
  const [scenes, characters, links, states] = await Promise.all([
    supabase.from('scenes').select('id, scene_number, title, story_day, shoot_day_id').eq('project_id', projectId).eq('omitted', false).is('removed_at', null),
    supabase.from('characters').select('id, name').eq('project_id', projectId),
    supabase.from('scene_characters').select('scene_id, character_id').eq('project_id', projectId),
    supabase.from('scene_states').select('scene_id, character_id, look').eq('project_id', projectId),
  ]);
  for (const r of [scenes, characters, links, states]) if (r.error) throw r.error;
  return {
    today, day,
    // A scene is on the day by its link; one linked elsewhere gets 0 (never matches), an unlinked one stays null (the unsplit fallback).
    scenes: ((scenes.data ?? []) as Array<{ id: string; scene_number: number; title: string; story_day: number | null; shoot_day_id: string | null }>)
      .map(({ shoot_day_id, ...s }) => ({ ...s, shoot_day: shoot_day_id == null ? null : shoot_day_id === found.id ? found.day_number : 0 })),
    characters: (characters.data ?? []) as Array<{ id: string; name: string }>,
    sceneCharacters: (links.data ?? []) as Array<{ scene_id: string; character_id: string }>,
    states: (states.data ?? []) as Array<{ scene_id: string; character_id: string; look: string }>,
  };
}

/** Usernames by account id, for naming who runs a project. A nicety: a failed read gives none. */
export async function getUsernames(ids: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (!unique.length) return new Map();
  const { data, error } = await supabase.from('profiles').select('id, username').in('id', unique);
  if (error) return new Map();
  return new Map((data ?? []).filter((p) => p.username).map((p) => [p.id, p.username as string]));
}

/**
 * What decides whether an owner's own production gets the director's day card (BACKLOG 3.51, slice 19): the owned projects that
 * have a dated call sheet, and the crew rows (main craft plus extra crafts) of those projects. Read through the owner's access.
 */
export async function getOwnerDirectionFacts(ownedIds: string[]): Promise<{ dated: Set<string>; crew: import('@/lib/today/director').OwnerCrewRow[] }> {
  if (!ownedIds.length) return { dated: new Set(), crew: [] };
  const [sheets, crew, extra] = await Promise.all([
    supabase.from('call_sheets').select('project_id').in('project_id', ownedIds).not('shoot_date', 'is', null),
    supabase.from('project_crew').select('project_id, user_id, status, craft').in('project_id', ownedIds),
    supabase.from('project_crew_crafts').select('project_id, user_id, craft').in('project_id', ownedIds),
  ]);
  for (const r of [sheets, crew, extra]) if (r.error) throw r.error;
  const more = new Map<string, string[]>();
  for (const e of (extra.data ?? []) as Array<{ project_id: string; user_id: string; craft: string }>) {
    const k = `${e.project_id}:${e.user_id}`;
    more.set(k, [...(more.get(k) ?? []), e.craft]);
  }
  return {
    dated: new Set(((sheets.data ?? []) as Array<{ project_id: string }>).map((s) => s.project_id)),
    crew: ((crew.data ?? []) as Array<{ project_id: string; user_id: string; status: string | null; craft: string | null }>)
      .map((c) => ({ ...c, crafts: more.get(`${c.project_id}:${c.user_id}`) ?? [] })),
  };
}

/**
 * Everything the director's live day reads for one production (BACKLOG 3.51, slice 19): today's call sheet (else the next dated one,
 * to name), its clock stamps, the project's scenes and shots, and the script supervisor's takes. All through the person's own
 * access, so a person who may not read a part simply sees that part empty. Throws if any read fails.
 */
export async function getLiveDayData(projectId: string, today: string): Promise<{
  title: string;
  sheet: import('@/lib/today/live-day').LiveSheet | null;
  next: { shoot_day: number; shoot_date: string | null } | null;
  clockRows: Array<{ kind: string; at: string }>;
  scenes: import('@/lib/today/live-day').LiveScene[];
  shots: import('@/lib/today/live-day').LiveShot[];
  takes: import('@/lib/studio/lined-script').ScriptTake[];
}> {
  const { pickLiveSheet } = await import('@/lib/today/live-day');
  const { listRecords } = await import('@/lib/supabase/productionRecords');
  const [proj, sheets] = await Promise.all([
    supabase.from('projects').select('title').eq('id', projectId).maybeSingle(),
    supabase.from('call_sheets').select('id, shoot_day, shoot_day_id, shoot_date, estimated_wrap').eq('project_id', projectId).not('shoot_date', 'is', null),
  ]);
  if (proj.error) throw proj.error;
  if (sheets.error) throw sheets.error;
  const picked = pickLiveSheet((sheets.data ?? []) as import('@/lib/today/live-day').LiveSheet[], today);
  const base = { title: proj.data?.title ?? 'This production', next: picked.next ? { shoot_day: picked.next.shoot_day, shoot_date: picked.next.shoot_date } : null };
  if (!picked.today) return { ...base, sheet: null, clockRows: [], scenes: [], shots: [], takes: [] };
  const [log, scenes, shots, takes] = await Promise.all([
    supabase.from('set_log').select('kind, at').eq('call_sheet_id', picked.today.id).in('kind', ['call', 'rolling', 'lunch', 'back', 'wrap']),
    supabase.from('scenes').select('id, scene_number, heading, title, est_duration, status, shoot_day, shoot_day_id').eq('project_id', projectId).eq('omitted', false).is('removed_at', null),
    supabase.from('shots').select('id, scene_id, shot_number, order_index, status').eq('project_id', projectId),
    listRecords(projectId, 'scriptNotes'),
  ]);
  for (const r of [log, scenes, shots]) if (r.error) throw r.error;
  return {
    ...base, sheet: picked.today,
    clockRows: (log.data ?? []) as Array<{ kind: string; at: string }>,
    scenes: (scenes.data ?? []) as import('@/lib/today/live-day').LiveScene[],
    shots: (shots.data ?? []) as import('@/lib/today/live-day').LiveShot[],
    takes: takes as unknown as import('@/lib/studio/lined-script').ScriptTake[],
  };
}

/** What is still asked of a performer once the shoot is over (ADR and walla lines for a character they play, and a coming issued pickup day that calls them), per project. Reads only what RLS lets this person read; a project whose records are closed to them is left out, not guessed. */
export async function getAfterShoot(userId: string, today: string): Promise<{ items: import('@/lib/studio/after-shoot').AfterShoot[]; titles: Map<string, string> }> {
  const { afterShoot } = await import('@/lib/studio/after-shoot');
  const { listRecords } = await import('@/lib/supabase/productionRecords');
  const cast = await supabase.from('character_castings').select('project_id, character_id').eq('crew_user_id', userId).not('character_id', 'is', null);
  if (cast.error) throw cast.error;
  const castings = (cast.data ?? []) as Array<{ project_id: string; character_id: string }>;
  const projectIds = Array.from(new Set(castings.map((c) => c.project_id)));
  if (projectIds.length === 0) return { items: [], titles: new Map() };
  const characterIds = Array.from(new Set(castings.map((c) => c.character_id)));
  const [sheets, calls, proj, ...records] = await Promise.all([
    supabase.from('call_sheets').select('id, project_id, shoot_date, pickup').in('project_id', projectIds).not('shoot_date', 'is', null).not('issued_at', 'is', null),
    // The sheets that call this performer, by their own name or by a character they play (a pickup day is named by these). Only
    // issued sheets are read above, so a draft never shows as a call.
    supabase.from('call_sheet_calls').select('call_sheet_id').in('project_id', projectIds).or(`crew_user_id.eq.${userId},character_id.in.(${characterIds.join(',')})`),
    supabase.from('projects').select('id, title').in('id', projectIds),
    ...projectIds.map((id) => listRecords(id, 'spotting').then((r) => r.map((x) => ({ ...(x as Record<string, unknown>), project_id: id })), () => [])),
  ]);
  if (sheets.error) throw sheets.error;
  if (proj.error) throw proj.error;
  // A failed read of the calls only loses the pickup line; what is asked (ADR, walla) still shows.
  const calledOn = new Set(calls.error ? [] : (calls.data ?? []).map((r) => r.call_sheet_id));
  const spots = records.flat() as unknown as import('@/lib/studio/after-shoot').SpotRow[];
  return {
    items: afterShoot({ castings, spots, sheets: (sheets.data ?? []) as import('@/lib/studio/after-shoot').SheetRow[], today, calledOn }),
    titles: new Map((proj.data ?? []).map((p) => [p.id, p.title])),
  };
}

/** The scenes a person plays in, per project, with the next shoot day each is scheduled on (their castings, the scene's cast, the scene's day and that day's call sheet date). RLS decides what they can read. */
export async function getMyScenes(userId: string, today: string): Promise<Array<{ project_id: string; title: string; work: import('@/lib/today/role-work').RoleWork }>> {
  const { roleWork } = await import('@/lib/today/role-work');
  const cast = await supabase.from('character_castings').select('project_id, character_id').eq('crew_user_id', userId).not('character_id', 'is', null);
  if (cast.error) throw cast.error;
  const byProject = new Map<string, string[]>();
  for (const c of (cast.data ?? []) as Array<{ project_id: string; character_id: string }>) byProject.set(c.project_id, [...(byProject.get(c.project_id) ?? []), c.character_id]);
  const out: Array<{ project_id: string; title: string; work: import('@/lib/today/role-work').RoleWork }> = [];
  for (const [project_id, ids] of byProject) {
    const [links, sheets, proj] = await Promise.all([
      supabase.from('scene_characters').select('scene_id, characters(name)').eq('project_id', project_id).in('character_id', ids),
      supabase.from('call_sheets').select('shoot_day_id, shoot_date').eq('project_id', project_id).not('shoot_date', 'is', null).not('shoot_day_id', 'is', null),
      supabase.from('projects').select('title').eq('id', project_id).maybeSingle(),
    ]);
    if (links.error) throw links.error;
    if (sheets.error) throw sheets.error;
    const sceneIds = Array.from(new Set((links.data ?? []).map((l) => l.scene_id)));
    if (sceneIds.length === 0) continue;
    // A scene is on a day by the day's record (shoot_day_id), not by the number it happens to carry.
    const [scenes, dayRows] = await Promise.all([
      supabase.from('scenes').select('id, project_id, scene_number, heading, shoot_day_id').in('id', sceneIds).eq('omitted', false).is('removed_at', null),
      supabase.from('shoot_days').select('id, day_number').eq('project_id', project_id),
    ]);
    if (scenes.error) throw scenes.error;
    if (dayRows.error) throw dayRows.error;
    const dateOfDay = new Map((sheets.data ?? []).map((s) => [s.shoot_day_id as string, s.shoot_date as string]));
    const numberOfDay = new Map((dayRows.data ?? []).map((d) => [d.id, d.day_number]));
    const rows = scenes.data ?? [];
    const work = roleWork({
      project_id, scenes: rows.map((s) => ({ id: s.id, project_id: s.project_id, scene_number: s.scene_number, heading: s.heading })),
      sources: (links.data ?? []).map((l) => ({ scene_id: l.scene_id, why: `as ${(l.characters as unknown as { name: string } | null)?.name ?? 'your character'}` })),
      days: rows.filter((s) => s.shoot_day_id != null && dateOfDay.has(s.shoot_day_id) && numberOfDay.has(s.shoot_day_id)).map((s) => ({ scene_id: s.id, day_number: numberOfDay.get(s.shoot_day_id as string)!, date: dateOfDay.get(s.shoot_day_id as string)! })),
      tasks: [], elements: [], post: [], changes: [], acked: new Set<string>(), unconfirmedSheets: 0,
    }, today);
    if (work.scenes.length) out.push({ project_id, title: proj.data?.title ?? 'A project', work });
  }
  return out;
}
