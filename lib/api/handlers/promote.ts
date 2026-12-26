// POST /api/v1/projects/{pid}/intake/{id}/promote (build pack slice 5, 2.4): a person moves one of their own kept items
// into the project as a Spark (an item of the spark kind), a Reference (a Library link) or a Note (a Library note), and
// the kept item remembers what it became. People only, under their own session: the insert is theirs, so the event log
// names them, with the surface their screen sent and this request's id. A second press finds what the first made and
// writes nothing new, so a promote that stopped half way is finished by pressing again.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { tierOf, type Tier } from '@/lib/core/provenance';
import { effectiveState } from '@/lib/intake/visible';
import { MAX_TEXT } from '@/lib/os/kinds';
import { classifyUrl } from '@/lib/studio/media-kind';
import { linkRow, noteRow } from '@/lib/studio/library-rows';
import { openProject } from '../access';
import { ApiError, fromPostgres } from '../errors';
import { take } from '../meter';
import type { Principal } from '../principal';
import { parseId, parseIntakePromote } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
type IntakeRow = Pick<Database['public']['Tables']['intake_items']['Row'], 'id' | 'key' | 'raw' | 'state' | 'meta' | 'promoted_item'>;

export interface PromoteResult {
  entity: { id: string; kind: string; label: string; tier: Tier; table: 'project_items' | 'media' };
  created: boolean;
  /** False when the thing was made but the kept item could not be marked: promoting again marks it. */
  marked: boolean;
  /** True when the project's copy keeps only the first part of the text. */
  truncated: boolean;
}

/** The project_items fields check allows 16,000 bytes; a spark's text stays well inside it. */
const SPARK_TEXT_BYTES = 12000;
/** The longest address looked up by value (it travels in the request's own address). */
const MAX_LOOKUP_URL = 2000;

/** Cut to `chars` code points, then until it fits `bytes`; whether anything was cut. */
function cut(s: string, chars: number, bytes: number): { text: string; cut: boolean } {
  let points = [...s];
  let was = false;
  if (points.length > chars) { points = points.slice(0, chars); was = true; }
  while (points.length && Buffer.byteLength(points.join(''), 'utf8') > bytes) { points = points.slice(0, Math.floor(points.length * 0.9)); was = true; }
  return { text: points.join(''), cut: was };
}

const fold = (s: string) => s.replace(/\s+/g, ' ').trim();

/** The label: the person's own, else a link's title from its details, else the note's first line or the link itself. */
export function promoteLabel(row: { key: string; raw: string; meta: unknown }, given?: string): string {
  if (given) return given;
  const isLink = row.key.startsWith('ik1:url:');
  const title = isLink ? (row.meta as { title?: unknown } | null)?.title : undefined;
  const base = typeof title === 'string' && fold(title) ? fold(title) : fold(isLink ? row.raw : row.raw.split('\n').find((l) => l.trim()) ?? row.raw);
  return [...(base || 'Spark')].slice(0, 200).join('');
}

export async function promoteIntake(client: Client, principal: Principal, rawPid: string, rawId: string, bodyText: string): Promise<PromoteResult> {
  requireScope(principal, 'intake.promote');
  const pid = parseId(rawPid);
  const id = parseId(rawId);
  const body = parseIntakePromote(bodyText);
  await take(client, pid, 'intake.promote');
  // Can this person open the project (the creator, or confirmed crew on a project that is not private)?
  await openProject(client, principal.userId, pid, []);
  const me = principal.userId;

  // 1. The kept item, the caller's own on this project.
  const cur = await client.from('intake_items').select('id, key, raw, state, meta, promoted_item')
    .eq('project_id', pid).eq('user_id', me).eq('id', id).maybeSingle();
  if (cur.error) throw fromPostgres(cur.error);
  if (!cur.data) throw new ApiError('not_found');
  const row = cur.data as IntakeRow;
  const isLink = row.key.startsWith('ik1:url:');

  // 2. Only a link can become a reference.
  if (body.as === 'reference' && !isLink) throw new ApiError('invalid', { reason: 'not_a_link', path: 'as' });

  // 3. Already in the project: answer with that thing and write nothing.
  if (effectiveState(row).state === 'promoted' && row.promoted_item) {
    const e = await client.from('entities').select('id, kind, label').eq('id', row.promoted_item).eq('project_id', pid).maybeSingle();
    if (e.error) throw fromPostgres(e.error);
    if (e.data) {
      const table = e.data.kind === 'media' ? 'media' as const : 'project_items' as const;
      let mediaKind: string | null = null;
      if (table === 'media') {
        const m = await client.from('media').select('kind').eq('id', e.data.id).maybeSingle();
        if (m.error) throw fromPostgres(m.error);
        mediaKind = m.data?.kind ?? null;
      }
      return { entity: { id: e.data.id, kind: e.data.kind, label: e.data.label, tier: tierOf(e.data.kind, { mediaKind }), table }, created: false, marked: true, truncated: false };
    }
  }

  // 4. The label.
  const label = promoteLabel(row, body.label);

  // 5. Find what an earlier press made, or make it.
  let entity: PromoteResult['entity'];
  let created = false;
  let truncated = false;
  if (body.as === 'spark') {
    const found = await client.from('project_items').select('id, kind, label')
      .eq('project_id', pid).eq('kind', 'spark').eq('created_by', me).eq('fields->>intake_key', row.key).limit(1).maybeSingle();
    if (found.error) throw fromPostgres(found.error);
    if (found.data) entity = { id: found.data.id, kind: 'spark', label: found.data.label, tier: 'spark', table: 'project_items' };
    else {
      const t = cut(row.raw, MAX_TEXT, SPARK_TEXT_BYTES);
      truncated = t.cut;
      const fields = isLink ? { url: t.text, intake_key: row.key } : { text: t.text, intake_key: row.key };
      // created_by is its default, auth.uid(): signed-in users may write only these five columns.
      const ins = await client.from('project_items').insert({ project_id: pid, kind: 'spark', label, fields, sort_order: 0 })
        .select('id, label').single();
      if (ins.error) throw fromPostgres(ins.error);
      entity = { id: ins.data.id, kind: 'spark', label: ins.data.label, tier: 'spark', table: 'project_items' };
      created = true;
    }
  } else if (body.as === 'reference') {
    const link = classifyUrl(row.raw);
    if (!link) throw new ApiError('invalid', { reason: 'not_a_link', path: 'as' });
    // An address too long for a request's own address is not looked for (a repeat press may then add a second copy).
    const found = link.url.length > MAX_LOOKUP_URL ? { data: null } : await client.from('media').select('id, kind, title')
      .eq('project_id', pid).eq('created_by', me).eq('external_url', link.url).limit(1).maybeSingle();
    if ('error' in found && found.error) throw fromPostgres(found.error);
    if (found.data) entity = { id: found.data.id, kind: 'media', label: found.data.title, tier: tierOf('media', { mediaKind: found.data.kind }), table: 'media' };
    else {
      const ins = await client.from('media').insert(linkRow(pid, me, { url: row.raw, title: label })!).select('id, kind, title').single();
      if (ins.error) throw fromPostgres(ins.error);
      entity = { id: ins.data.id, kind: 'media', label: ins.data.title, tier: tierOf('media', { mediaKind: ins.data.kind }), table: 'media' };
      created = true;
    }
  } else {
    const note = noteRow(pid, me, { title: label, text: row.raw });
    if (!note) throw new ApiError('invalid', { reason: 'empty', path: 'raw' });
    truncated = note.truncated;
    // Matched on the title (short), then the text compared here: a whole note in the request address could be too long.
    const same = await client.from('media').select('id, title, notes')
      .eq('project_id', pid).eq('created_by', me).eq('kind', 'note').eq('title', note.row.title).limit(50);
    if (same.error) throw fromPostgres(same.error);
    const found = { data: (same.data ?? []).find((m) => m.notes === note.row.notes) ?? null };
    if (found.data) entity = { id: found.data.id, kind: 'media', label: found.data.title, tier: 'concept', table: 'media' };
    else {
      const ins = await client.from('media').insert(note.row).select('id, title').single();
      if (ins.error) throw fromPostgres(ins.error);
      entity = { id: ins.data.id, kind: 'media', label: ins.data.title, tier: 'concept', table: 'media' };
      created = true;
    }
  }

  // 6. Mark the kept item. If this fails, the thing is still in the project, and a second press finds it and marks it.
  const mark = await client.from('intake_items').update({ state: 'promoted', promoted_item: entity.id })
    .eq('project_id', pid).eq('user_id', me).eq('id', id).select('id');
  const marked = !mark.error && (mark.data?.length ?? 0) > 0;

  return { entity, created, marked, truncated };
}
