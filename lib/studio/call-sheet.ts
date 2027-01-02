// What an issued call sheet sent out, and whether the draft has moved on
// since. Mirrors internal.call_sheet_snapshot() in the database, so the
// Studio can tell "changed since v2" without a round trip. Pure.

import type { Json } from '@/lib/supabase/database.types';

/** What a pickup day is, said the same way on the printed sheet, the crew's page and My calls. */
export const PICKUP_MEANS = 'Shots missed or added after the main schedule.';
export const PICKUP_LINE = `Pickup day: ${PICKUP_MEANS.charAt(0).toLowerCase()}${PICKUP_MEANS.slice(1)}`;

type SheetFields = {
  shoot_date: string | null; general_call: string | null; shooting_call: string | null; estimated_wrap: string | null;
  location_address: string | null; weather: string | null; notes: string | null;
  /** Emergency details: absent on a sheet issued before they existed, which reads as empty. */
  hospital_name?: string | null; hospital_address?: string | null; hospital_phone?: string | null; police_phone?: string | null; medic?: string | null;
};
type SheetInput = SheetFields & { pickup?: boolean | null };
type CallFields = { crew_user_id: string | null; character_id?: string | null; character_name: string | null; call_time: string | null; remarks: string | null };

export interface CallEntry { call_time: string | null; remarks: string | null }
export interface CallSheetSnapshot extends SheetFields {
  /** A pickup day; written only when true, so a sheet issued before this existed, or an ordinary one, has none. */
  pickup?: true;
  calls: Record<string, CallEntry>;
  cast_calls: Record<string, CallEntry>;
  /** The same calls by character id (with the name each had when issued); absent on a sheet issued before this existed. */
  cast_by_id?: Record<string, CallEntry & { name: string | null }>;
}

const FIELDS: (keyof SheetFields)[] = ['shoot_date', 'general_call', 'shooting_call', 'estimated_wrap', 'location_address', 'weather', 'notes', 'hospital_name', 'hospital_address', 'hospital_phone', 'police_phone', 'medic'];

export const EMERGENCY_FIELDS = ['hospital_name', 'hospital_address', 'hospital_phone', 'police_phone', 'medic'] as const;

export function snapshotOf(sheet: SheetInput, calls: CallFields[]): CallSheetSnapshot {
  const out = { calls: {}, cast_calls: {}, cast_by_id: {} } as CallSheetSnapshot;
  for (const k of FIELDS) out[k] = sheet[k] ?? null;
  if (sheet.pickup) out.pickup = true;
  for (const c of calls) {
    const entry = { call_time: c.call_time ?? null, remarks: c.remarks ?? null };
    if (c.crew_user_id) out.calls[c.crew_user_id] = entry;
    else if (c.character_name) out.cast_calls[c.character_name] = entry;
    if (!c.crew_user_id && c.character_id) out.cast_by_id![c.character_id] = { ...entry, name: c.character_name ?? null };
  }
  return out;
}

/** Reads the `issued` column; null when the sheet hasn't been issued. */
export function toSnapshot(raw: Json | null | undefined): CallSheetSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out = { calls: {}, cast_calls: {} } as CallSheetSnapshot;
  for (const k of FIELDS) out[k] = typeof r[k] === 'string' ? (r[k] as string) : null;
  if (r.pickup === true) out.pickup = true;
  for (const key of ['calls', 'cast_calls'] as const) {
    const m = r[key];
    if (m && typeof m === 'object' && !Array.isArray(m)) {
      for (const [who, v] of Object.entries(m as Record<string, Record<string, unknown> | null>)) {
        out[key][who] = { call_time: typeof v?.call_time === 'string' ? v.call_time : null, remarks: typeof v?.remarks === 'string' ? v.remarks : null };
      }
    }
  }
  const byId = r.cast_by_id;
  if (byId && typeof byId === 'object' && !Array.isArray(byId)) {
    out.cast_by_id = {};
    for (const [id, v] of Object.entries(byId as Record<string, Record<string, unknown> | null>)) {
      out.cast_by_id[id] = { call_time: typeof v?.call_time === 'string' ? v.call_time : null, remarks: typeof v?.remarks === 'string' ? v.remarks : null, name: typeof v?.name === 'string' ? v.name : null };
    }
  }
  return out;
}

const canonical = (v: unknown): unknown =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical((v as Record<string, unknown>)[k])]))
    : v;

// A sheet issued before `cast_by_id` existed has none: compare by name only, so it does not read as changed.
const comparable = (v: CallSheetSnapshot | null, byId: boolean) => (v && !byId ? { ...v, cast_by_id: undefined } : v);

export function sameSnapshot(a: CallSheetSnapshot | null, b: CallSheetSnapshot | null): boolean {
  const byId = !!a?.cast_by_id && !!b?.cast_by_id;
  return JSON.stringify(canonical(comparable(a, byId))) === JSON.stringify(canonical(comparable(b, byId)));
}

/** What changed between two versions, in the words the crew get. */
export function changesBetween(prev: CallSheetSnapshot, next: CallSheetSnapshot): string[] {
  const labels: Record<keyof SheetFields, string> = {
    shoot_date: 'date', general_call: 'general call', shooting_call: 'shooting call', estimated_wrap: 'wrap',
    location_address: 'location', weather: 'weather', notes: 'notes',
    hospital_name: 'emergency details', hospital_address: 'emergency details', hospital_phone: 'emergency details', police_phone: 'emergency details', medic: 'emergency details',
  };
  const out = Array.from(new Set(FIELDS.filter((k) => (prev[k] ?? null) !== (next[k] ?? null)).map((k) => labels[k])));
  const moved = (a: Record<string, CallEntry>, b: Record<string, CallEntry>) =>
    Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))
      .filter((k) => a[k]?.call_time !== b[k]?.call_time || a[k]?.remarks !== b[k]?.remarks).length;
  if (!!prev.pickup !== !!next.pickup) out.push('pickup day');
  const calls = moved(prev.calls, next.calls) + moved(prev.cast_calls, next.cast_calls);
  if (calls) out.push(`${calls} call${calls === 1 ? '' : 's'}`);
  return out;
}

export type IssueState =
  | { status: 'draft' }
  | { status: 'issued'; version: number }
  | { status: 'changed'; version: number; changes: string[] };

export function issueState(sheet: (SheetInput & { version: number; issued: Json | null }) | undefined, calls: CallFields[]): IssueState {
  if (!sheet || !sheet.version) return { status: 'draft' };
  const issued = toSnapshot(sheet.issued);
  const now = snapshotOf(sheet, calls);
  if (!issued || sameSnapshot(issued, now)) return { status: 'issued', version: sheet.version };
  return { status: 'changed', version: sheet.version, changes: changesBetween(issued, now) };
}

/** One person's call: their own, else the call of a role they're cast in. */
export function callFor(snap: CallSheetSnapshot, userId: string, castAs: string[], castIds: string[] = []): (CallEntry & { as?: string }) | null {
  if (snap.calls[userId]) return snap.calls[userId];
  // By the character's id when the sheet has it: a character renamed since issuing still finds its call.
  const byId = snap.cast_by_id && [...castIds].sort().find((id) => snap.cast_by_id![id]);
  if (byId && snap.cast_by_id) {
    const { name, ...entry } = snap.cast_by_id[byId];
    return { ...entry, as: castAs[castIds.indexOf(byId)] ?? name ?? undefined };
  }
  // A call is filed under the name as it was typed ("Dock Boy"), a casting under the character's upper-case name: match on
  // the name, not on how it was cased. `cast_calls` can contain case-variant keys (e.g. "Maya" and "MAYA") because the
  // column is case-sensitive; search with exact-case priority so we never silently pick the wrong entry.
  const entries = Object.entries(snap.cast_calls);
  const role = [...castAs].sort().find(
    (name) =>
      entries.some(([k]) => k.trim() === name.trim()) ||
      entries.some(([k]) => k.trim().toUpperCase() === name.trim().toUpperCase()),
  );
  if (!role) return null;
  const hit =
    entries.find(([k]) => k.trim() === role.trim()) ??
    entries.find(([k]) => k.trim().toUpperCase() === role.trim().toUpperCase());
  return hit ? { ...hit[1], as: role } : null;
}

/** Who an issued call is for, as the panel files it: a crew member, or a character (by id, with its name as the label). */
export type IssuedCallTarget = { crew_user_id: string } | { character_id: string; character_name: string };

/**
 * One target's entry in an issued snapshot. A cast call is read by character
 * id first (`cast_by_id`, filed when the sheet was issued): a character
 * renamed since still finds its call. A sheet issued before `cast_by_id`
 * existed has none, so it falls back to the name filing.
 */
export function issuedCallFor(snap: CallSheetSnapshot, target: IssuedCallTarget): CallEntry & { name?: string | null } | undefined {
  if ('crew_user_id' in target) return snap.calls[target.crew_user_id];
  return snap.cast_by_id?.[target.character_id] ?? snap.cast_calls[target.character_name];
}

export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '');

/** How many days are issued, still draft, or changed since they were sent. */
export function issueTally(states: IssueState[]): { issued: number; draft: number; changed: number } {
  const t = { issued: 0, draft: 0, changed: 0 };
  for (const st of states) t[st.status]++;
  return t;
}

/** Who starts on the general call when a sheet is seeded (the owner's rule, 2026-12-25): each speaking cast member, by character id,
 *  when the sheet has a general call and the person has no call yet. Nobody otherwise. People change their own row by hand. */
export function castSeedTargets(entries: readonly { id: string; name: string }[], generalCall: string | null | undefined, has: (id: string) => boolean): { character_id: string; character_name: string }[] {
  if (!generalCall) return [];
  return entries.filter((e) => !has(e.id)).map((e) => ({ character_id: e.id, character_name: e.name }));
}

const hm = (t: string | null | undefined) => (t ?? '').slice(0, 5);

/** A cast member's call against the general call (the owner's rule, 2026-12-26): on the general call, or set earlier for them alone.
 *  A later time is kept as typed but read as "later", so the panel can say it. */
export function callAgainstGeneral(generalCall: string | null | undefined, personal: string | null | undefined): 'general' | 'earlier' | 'later' {
  const g = hm(generalCall), p = hm(personal);
  if (!p || !g || p === g) return 'general';
  return p < g ? 'earlier' : 'later';
}

/** When the general call moves, the cast calls that were on it move with it; a call set earlier (or later) for one person stays theirs. */
export function followGeneralCall<T extends { id: string; character_id: string | null; call_time: string | null }>(calls: readonly T[], before: string | null | undefined, after: string | null | undefined): T[] {
  const b = hm(before), a = hm(after);
  if (!b || !a || a === b) return [];
  return calls.filter((c) => c.character_id && hm(c.call_time) === b);
}
