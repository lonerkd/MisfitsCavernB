// The Changes page's reading of the event log (build pack slice 3, 3.3). Pure. The log itself is append-only and keeps
// every save; quick runs of edits are folded here, when read, so the log never rewrites what it recorded.
import { columnWord, kindWord } from './columns';

export interface ApiEvent {
  id: number;
  at: string;
  actor: { user: { id: string; name: string | null } | null; agent: string | null };
  source: string;
  surface: string | null;
  table: string;
  row_id: string;
  op: 'insert' | 'update' | 'delete';
  cols: string[];
  label: string | null;
  sandbox_id: string | null;
}

export interface ChangeLine {
  key: string;
  day: string;
  at: string;
  actor: { kind: 'person' | 'agent' | 'cavern'; name: string | null; userId: string | null; agentId: string | null };
  verb: 'added' | 'changed' | 'removed';
  thing: { table: string; rowId: string; label: string | null; kindWord: string };
  fields: string[];
  events: number[];
  surface: string | null;
}

const RUN_MS = 60_000;

function dayIn(at: string, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
}

function sameActor(a: ApiEvent, b: ApiEvent): boolean {
  return (a.actor.user?.id ?? null) === (b.actor.user?.id ?? null) && a.actor.agent === b.actor.agent;
}

function actorOf(e: ApiEvent): ChangeLine['actor'] {
  if (e.actor.agent) return { kind: 'agent', name: null, userId: e.actor.user?.id ?? null, agentId: e.actor.agent };
  if (e.actor.user) return { kind: 'person', name: e.actor.user.name, userId: e.actor.user.id, agentId: null };
  return { kind: 'cavern', name: 'The Cavern', userId: null, agentId: null };
}

/**
 * Events newest first (as the page reads them) to lines newest first. Consecutive updates of one row by one actor, each
 * within 60 seconds of the next, are one line; an insert followed by such updates reads as added; a removal is never
 * folded. A line keeps its newest event's id as its key, so a run cut by a page boundary continues under the same key
 * when the older page is merged on.
 */
export function project(events: readonly ApiEvent[], opts: { timeZone: string }): ChangeLine[] {
  const lines: ChangeLine[] = [];
  let open: { line: ChangeLine; oldest: ApiEvent } | null = null;
  for (const e of events) {
    const joins = open !== null && e.op !== 'delete' && open.line.verb !== 'removed'
      && open.oldest.op === 'update' && open.oldest.table === e.table && open.oldest.row_id === e.row_id
      && sameActor(open.oldest, e) && Date.parse(open.oldest.at) - Date.parse(e.at) <= RUN_MS;
    if (open && joins) {
      open.line.events.push(e.id);
      if (e.op === 'insert') {
        open.line.verb = 'added';
        open.line.fields = [];
      } else if (open.line.verb === 'changed') {
        for (const c of e.cols) {
          const w = columnWord(e.table, c);
          if (!open.line.fields.includes(w)) open.line.fields.push(w);
        }
      }
      open.oldest = e;
      continue;
    }
    const line: ChangeLine = {
      key: String(e.id),
      day: dayIn(e.at, opts.timeZone),
      at: e.at,
      actor: actorOf(e),
      verb: e.op === 'insert' ? 'added' : e.op === 'delete' ? 'removed' : 'changed',
      thing: { table: e.table, rowId: e.row_id, label: e.label, kindWord: kindWord(e.table) },
      fields: e.op === 'update' ? [...new Set(e.cols.map((c) => columnWord(e.table, c)))] : [],
      events: [e.id],
      surface: e.surface,
    };
    lines.push(line);
    open = { line, oldest: e };
  }
  return lines;
}

/** Merge an older page's lines onto the lines already shown, continuing a run cut by the page boundary. */
export function mergePages(events: readonly ApiEvent[], older: readonly ApiEvent[], opts: { timeZone: string }): ChangeLine[] {
  return project([...events, ...older], opts);
}
