'use client';

// A draft opened (BACKLOG 3.88 slice 17): its changes as sentences, each staged field editable in place and each change
// removable; Add a change; share with the people who shape the project; send for review; apply now; delete. Someone
// else's draft, and a draft one of your agents made, are read-only here (an agent's can still be deleted by you).
import { useCallback, useEffect, useState } from 'react';
import { shootDaysWithSentSheets } from '@/lib/supabase/sent-call-sheets';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/ui/Confirm';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { abandon, readDraft, rebase, share, stage, submit, unstage, versions, DraftError, type DraftChange, type DraftItem, type RegistryTable } from '@/lib/drafts/api';
import { editableColumns, fieldKind, fromInput } from '@/lib/drafts/fields';
import { stateWords } from '@/lib/drafts/groups';
import { changeSentence, conflictFields, conflictWhy, fieldMoves } from '@/lib/changes/review';
import { columnWord } from '@/lib/changes/columns';
import { AddChange } from './AddChange';

const quiet = { fontSize: 12, color: 'var(--fg-muted)' } as const;
/** A conflict that no edit can fix here (the row is gone, or a copy already exists): only Remove helps. */
const NO_EDIT = new Set(['gone', 'duplicate', 'not_permitted']);
const conflictKind = (c: DraftChange) => (c.conflict as { kind?: string } | null)?.kind ?? null;

/** What a refusal from the API means to the person, in a sentence. */
export function refusalWords(e: unknown): string {
  if (e instanceof DraftError) {
    if (e.reason === 'sandbox_limit') return 'You have as many open drafts on this project as it keeps. Send or delete one first.';
    if (e.reason === 'bad_value') return 'That value is not one this field takes.';
    if (e.reason === 'bad_column' || e.reason === 'bad_op') return 'That change is not one a draft can hold.';
    if (e.reason === 'too_many_changes') return 'This draft holds as many changes as it can. Send it or start another.';
    if (e.code === 'too_large') return 'This project has more rows than the list here can show.';
    if (e.reason === 'bad_json') return 'Those fields aren’t valid. Check the brackets and commas.';
    if (e.status === 404) return 'That draft is gone. It may have been applied, deleted or kept past its date.';
    if (e.status === 403) return 'You can’t do that with this draft.';
  }
  return 'That didn’t go through. Try again.';
}

function FieldEdit({ change, table, onSave, busy }: { change: DraftChange; table: RegistryTable | undefined; onSave: (patch: () => Record<string, unknown>) => void; busy: boolean }) {
  const op = change.op === 'insert' ? 'insert' : 'update';
  const cols = table ? editableColumns(table, op).filter((c) => c.name in change.patch) : [];
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(cols.map((c) => [c.name, change.patch[c.name] == null ? '' : typeof change.patch[c.name] === 'string' ? String(change.patch[c.name]) : JSON.stringify(change.patch[c.name])])));
  if (!cols.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {cols.map((c) => {
        const kind = fieldKind(c);
        const label = c.label ?? columnWord(change.table, c.name);
        const set = (v: string) => setVals((x) => ({ ...x, [c.name]: v }));
        if (kind === 'choice') return (
          <Select key={c.name} label={label} value={vals[c.name]} size="sm" onChange={(e) => set(e.target.value)}>
            {(c.allowed ?? []).map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
        );
        if (kind === 'long') return <Textarea key={c.name} label={label} value={vals[c.name]} onChange={(e) => set(e.target.value)} maxLength={5000} />;
        return <Input key={c.name} label={label} value={vals[c.name]} size="sm" type={kind === 'number' ? 'number' : kind === 'date' ? 'date' : 'text'} onChange={(e) => set(e.target.value)} />;
      })}
      <div>
        <Button size="sm" variant="quiet" isLoading={busy} onClick={() => onSave(() => Object.fromEntries(cols.map((c) => {
          const kind = fieldKind(c);
          if (c.name === 'fields') {
            try { return [c.name, JSON.parse(vals[c.name] || '{}')]; } catch { throw new DraftError(400, 'invalid', 'bad_json'); }
          }
          return [c.name, fromInput(kind, vals[c.name])];
        })))}>Save the change</Button>
      </div>
    </div>
  );
}

export function DraftView({ projectId, draft, me, tables, onChanged }: {
  projectId: string; draft: DraftItem; me: string | null; tables: readonly RegistryTable[]; onChanged: () => void;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [changes, setChanges] = useState<DraftChange[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [shared, setShared] = useState(draft.shared);
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const onError = useCallback((e: unknown) => toast(refusalWords(e), 'error'), [toast]);

  const mine = draft.owner_id === me && !draft.agent_id;
  const myAgents = draft.owner_id === me && !!draft.agent_id;
  const editable = mine && draft.state === 'open';
  const closable = (mine || myAgents) && (draft.state === 'open' || draft.state === 'in_review');

  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(async () => { setAttempt((n) => n + 1); }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      const d = await readDraft(draft.id);
      // A shoot day whose call sheet was sent: applying a new date changes it for everyone who has the sheet.
      const days = d.changes.filter((c) => c.table === 'shoot_days' && c.op === 'update').map((c) => c.row_id);
      const s = days.length ? await shootDaysWithSentSheets(projectId, days).catch(() => new Set<string>()) : new Set<string>();
      if (alive) { setChanges(d.changes); setSent(s); setFailed(false); }
    })().catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [draft.id, projectId, attempt]);

  const act = async (key: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try { await fn(); } catch (e) { toast(refusalWords(e), 'error'); } finally { setBusy(null); }
  };

  const restage = (c: DraftChange, read: () => Record<string, unknown>) => act(`edit-${c.id}`, async () => {
    const patch = read();
    // A staged insert takes more of its own fields as an update folded into it; an update restages on its own read,
    // unless it conflicted: then it is read again, so the edit is made against the row as it is now.
    let baseEvent = c.base_event ?? 0;
    let base = c.base ?? undefined;
    if (c.op !== 'insert' && c.status === 'conflict') {
      const v = (await versions(draft.id, c.table, [c.row_id])).items.find((x) => x.id === c.row_id);
      if (v) baseEvent = v.version;
      const cols = (c.conflict as { columns?: Array<{ name?: string; current?: unknown }> } | null)?.columns ?? [];
      const now = Object.fromEntries(cols.filter((x) => typeof x.name === 'string').map((x) => [x.name as string, x.current ?? null]));
      base = { ...(c.base ?? {}), ...now };
    }
    const row = c.op === 'insert' ? { table: c.table, op: 'update', row_id: c.row_id, base_event: 0, patch }
      : { table: c.table, op: 'update', row_id: c.row_id, base_event: baseEvent, base, patch };
    await stage(draft.id, [row]);
    setEditing(null);
    await reload();
    onChanged();
  });

  const apply = () => act('apply', async () => {
    try {
      const r = await submit(draft.id, 'apply');
      const n = r.applied?.length ?? 0;
      toast(`Applied ${n} change${n === 1 ? '' : 's'}`, 'success');
      onChanged();
    } catch (e) {
      if (e instanceof DraftError && e.status === 409) {
        toast('Someone changed these since. Look at the marked fields.', 'error');
        await reload();
        return;
      }
      throw e;
    }
  });

  const upToDate = () => act('rebase', async () => {
    const r = await rebase(draft.id);
    const n = r.conflicts.length;
    if (n) toast(`${n} change${n === 1 ? '' : 's'} clash${n === 1 ? 'es' : ''} with what changed since. Look at the marked fields.`, 'error');
    else toast(r.merged ? `Brought up to date, with ${r.merged} edit${r.merged === 1 ? '' : 's'} merged field by field` : r.moved || r.cleared ? 'Brought up to date' : 'Already up to date', 'success');
    await reload();
    onChanged();
  });

  const remove = () => act('delete', async () => {
    const ok = await confirm({ title: 'Delete this draft?', message: 'Its changes are not applied and cannot be brought back.', confirmLabel: 'Delete draft', danger: true });
    if (!ok) return;
    await abandon(draft.id);
    toast('Draft deleted', 'success');
    onChanged();
  });

  return (
    <div data-testid="draft-view" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 4px 12px' }}>
      <p style={{ ...quiet, margin: 0 }}>{stateWords({ state: draft.state, shared })}{myAgents ? ' · made by your agent' : ''}</p>
      {failed && <p role="alert" style={quiet}>Couldn’t read this draft. Open it again.</p>}
      {changes && !changes.length && <p style={{ ...quiet, margin: 0 }}>No changes in this draft yet.</p>}
      {changes && changes.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {changes.map((c) => {
            const table = tables.find((t) => t.table === c.table);
            const why = c.status === 'conflict' ? conflictWhy(c) : null;
            return (
              <li key={c.id} data-status={c.status} style={{ fontSize: 13, color: 'var(--fg)', paddingLeft: 10, borderLeft: `2px solid ${c.status === 'conflict' ? 'var(--warn)' : 'var(--hairline)'}` }}>
                {changeSentence(c)}
                {fieldMoves(c, c.row_scoped === true).map((m) => (
                  <span key={m.field} style={{ ...quiet, display: 'block' }}>{m.hidden ? m.field : `${m.field}: ${m.before ?? 'empty'} → ${m.after ?? 'empty'}`}</span>
                ))}
                {c.status === 'conflict' && conflictFields(c).map((m) => (
                  <span key={m.field} style={{ ...quiet, display: 'block', color: 'var(--warn)' }}>{m.field}: read as {m.base ?? 'empty'}, now {m.now ?? 'empty'}, yours {m.yours ?? 'empty'}</span>
                ))}
                {why && <span style={{ ...quiet, display: 'block', color: 'var(--warn)' }}>{why}</span>}
                {sent.has(c.row_id) && c.table === 'shoot_days' && (
                  <span style={{ ...quiet, display: 'block', color: 'var(--warn)' }}>This day has a sent call sheet. Applying changes the date on it for everyone who has it.</span>
                )}
                {editable && c.op !== 'delete' && (
                  editing === c.id
                    ? <FieldEdit change={c} table={table} busy={busy === `edit-${c.id}`} onSave={(p) => void restage(c, p)} />
                    : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                        {table && !c.row_scoped && !NO_EDIT.has(conflictKind(c) ?? '') && editableColumns(table, c.op === 'insert' ? 'insert' : 'update').some((col) => col.name in c.patch) && (
                          <Button size="sm" variant="quiet" onClick={() => setEditing(c.id)}>Edit</Button>
                        )}
                        <Button size="sm" variant="quiet" isLoading={busy === `rm-${c.id}`}
                          onClick={() => void act(`rm-${c.id}`, async () => { await unstage(draft.id, c.id); await reload(); onChanged(); })}>Remove from draft</Button>
                      </div>
                    )
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editable && <AddChange projectId={projectId} sandboxId={draft.id} tables={tables}
        stagedDays={(changes ?? []).filter((c) => c.table === 'shoot_days' && c.op === 'insert' && typeof c.patch.day_number === 'number').map((c) => c.patch.day_number as number)} onStaged={() => { void reload(); onChanged(); }} onError={onError} />}
      {editable && (
        <DiscSwitch on={shared} label="Share with the people who shape this project"
          onChange={(next) => void act('share', async () => { await share(draft.id, next); setShared(next); onChanged(); })} />
      )}
      {closable && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {editable && <Button size="sm" isLoading={busy === 'apply'} disabled={!changes?.length} onClick={() => void apply()}>Apply now</Button>}
          {editable && <Button size="sm" variant="quiet" isLoading={busy === 'rebase'} disabled={!changes?.length}
            onClick={() => void upToDate()}>Bring up to date</Button>}
          {editable && <Button size="sm" variant="quiet" isLoading={busy === 'review'} disabled={!changes?.length}
            onClick={() => void act('review', async () => { await submit(draft.id, 'review'); toast('Sent for review', 'success'); onChanged(); })}>Send for review</Button>}
          {closable && <Button size="sm" variant="danger" isLoading={busy === 'delete'} onClick={() => void remove()}>Delete draft</Button>}
        </div>
      )}
    </div>
  );
}
