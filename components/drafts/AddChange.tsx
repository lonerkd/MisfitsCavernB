'use client';

// "Add a change" on a draft (BACKLOG 3.88 slice 17): the common changes a person drafts, each offered only where the
// sandbox registry lets them write that table. A change is staged in the draft; nothing reaches the project until the
// draft is applied.
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { breakdown, scenes, shootDays, stage, things, versions, type RegistryTable } from '@/lib/drafts/api';
import { randomId } from '@/lib/drafts/ids';

type Recipe = 'thing.add' | 'thing.rename' | 'scene.note' | 'library.note' | 'day.add' | 'day.move' | 'element.add' | 'element.status';
type Row = { id: string; label: string; note?: string | null; date?: string | null; day?: number; status?: string | null };
const STATUSES = [{ v: 'needed', w: 'Needed' }, { v: 'sourcing', w: 'Sourcing' }, { v: 'ready', w: 'Ready' }];
const RECIPES: Array<{ id: Recipe; label: string; table: string; op: 'insert' | 'update' }> = [
  { id: 'thing.add', label: 'Add a thing', table: 'project_items', op: 'insert' },
  { id: 'thing.rename', label: 'Rename a thing', table: 'project_items', op: 'update' },
  { id: 'scene.note', label: 'Change a scene’s note', table: 'scenes', op: 'update' },
  { id: 'library.note', label: 'Add a Library note', table: 'media', op: 'insert' },
  { id: 'day.add', label: 'Add a shoot day', table: 'shoot_days', op: 'insert' },
  { id: 'day.move', label: 'Move a shoot day’s date', table: 'shoot_days', op: 'update' },
  { id: 'element.add', label: 'Add a breakdown element', table: 'breakdown_elements', op: 'insert' },
  { id: 'element.status', label: 'Change an element’s status', table: 'breakdown_elements', op: 'update' },
];
/** The recipes that pick an existing row, and the table each reads it from. */
const PICKS: Partial<Record<Recipe, string>> = { 'thing.rename': 'Thing', 'scene.note': 'Scene', 'day.move': 'Shoot day', 'element.status': 'Element' };

/** The recipes the registry allows: the table is registered and takes the operation. */
export function recipesFor(tables: readonly RegistryTable[]) {
  return RECIPES.filter((r) => tables.some((t) => t.table === r.table && t.ops.includes(r.op)));
}

export function AddChange({ projectId, sandboxId, tables, stagedDays = [], onStaged, onError }: {
  projectId: string; sandboxId: string; tables: readonly RegistryTable[];
  /** Day numbers this draft already adds, so a second new day takes the next one. */
  stagedDays?: readonly number[];
  onStaged: () => void; onError: (e: unknown) => void;
}) {
  const offered = recipesFor(tables);
  const [recipe, setRecipe] = useState<Recipe | ''>('');
  const [rows, setRows] = useState<Row[]>([]);
  const [cats, setCats] = useState<Array<{ id: string; label: string }>>([]);
  const [read, setRead] = useState(false);
  const [row, setRow] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const reading: Promise<Row[]> | null = recipe === 'thing.rename' ? things(projectId)
      : recipe === 'scene.note' ? scenes(projectId)
      : recipe === 'day.move' || recipe === 'day.add' ? shootDays(projectId)
      : recipe === 'element.status' || recipe === 'element.add'
        ? breakdown(projectId).then((b) => { if (alive) setCats(b.categories); return b.elements; })
        : null;
    reading?.then((r) => { if (alive) { setRows(r); setRead(true); } }).catch(onError);
    return () => { alive = false; };
  }, [recipe, projectId, onError]);
  const choose = (next: Recipe | '') => {
    setRecipe(next); setRow(''); setB(''); setRows([]); setCats([]); setRead(false);
    setA(next === 'thing.add' ? 'idea' : next === 'element.add' || next === 'element.status' ? 'needed' : '');
  };

  if (!offered.length) return null;
  const picked = rows.find((r) => r.id === row);

  const ready = recipe === 'thing.add' ? !!a.trim() && !!b.trim()
    : recipe === 'thing.rename' ? !!row && !!a.trim()
    : recipe === 'scene.note' ? !!row
    : recipe === 'library.note' ? !!b.trim()
    : recipe === 'day.add' ? read && /^\d{4}-\d{2}-\d{2}$/.test(a)
    : recipe === 'day.move' ? !!row && /^\d{4}-\d{2}-\d{2}$/.test(a) && a !== picked?.date
    : recipe === 'element.add' ? !!b.trim() && !!row
    : recipe === 'element.status' ? !!row && a !== picked?.status : false;
  // A new shoot day takes the next number after the project's last one.
  const nextDay = Math.max(rows.reduce((n, r) => Math.max(n, r.day ?? 0), 0), ...stagedDays, 0) + 1;

  const add = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      if (recipe === 'thing.add') {
        await stage(sandboxId, [{ table: 'project_items', op: 'insert', row_id: randomId(), patch: { kind: a.trim(), label: b.trim(), fields: {} } }]);
      } else if (recipe === 'library.note') {
        await stage(sandboxId, [{ table: 'media', op: 'insert', row_id: randomId(), patch: { kind: 'note', title: a.trim() || 'Note', notes: b.trim() } }]);
      } else if (recipe === 'day.add') {
        await stage(sandboxId, [{ table: 'shoot_days', op: 'insert', row_id: randomId(), patch: { day_number: nextDay, shoot_date: a } }]);
      } else if (recipe === 'element.add') {
        await stage(sandboxId, [{ table: 'breakdown_elements', op: 'insert', row_id: randomId(),
          patch: { name: b.trim(), status: a || 'needed', ...(row ? { category_id: row } : {}) } }]);
      } else {
        const table = recipe === 'thing.rename' ? 'project_items' : recipe === 'scene.note' ? 'scenes'
          : recipe === 'day.move' ? 'shoot_days' : 'breakdown_elements';
        const [{ version }] = (await versions(sandboxId, table, [row])).items;
        const [patch, base] = recipe === 'thing.rename' ? [{ label: a.trim() }, { label: picked?.label ?? null }]
          : recipe === 'scene.note' ? [{ note: a.trim() || null }, { note: picked?.note ?? null }]
          : recipe === 'day.move' ? [{ shoot_date: a }, { shoot_date: picked?.date ?? null }]
          : [{ status: a }, { status: picked?.status ?? null }];
        await stage(sandboxId, [{ table, op: 'update', row_id: row, base_event: version, base, patch }]);
      }
      choose('');
      onStaged();
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, border: '1px solid var(--hairline)', borderRadius: 'var(--r-sm)' }}>
      <Select label="Add a change" value={recipe} onChange={(e) => choose(e.target.value as Recipe | '')} size="sm">
        <option value="">Choose what to change</option>
        {offered.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </Select>
      {recipe && PICKS[recipe] && (
        <Select label={PICKS[recipe]} value={row} size="sm"
          onChange={(e) => {
            setRow(e.target.value);
            const r = rows.find((x) => x.id === e.target.value);
            setA(recipe === 'scene.note' ? (r?.note ?? '') : recipe === 'day.move' ? (r?.date ?? '')
              : recipe === 'element.status' ? (r?.status ?? 'needed') : (r?.label ?? ''));
          }}>
          <option value="">{read ? (rows.length ? 'Choose one' : 'None yet') : 'Reading…'}</option>
          {rows.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </Select>
      )}
      {recipe === 'thing.add' && (<>
        <Input label="Kind" value={a} onChange={(e) => setA(e.target.value)} size="sm" />
        <Input label="Name" value={b} onChange={(e) => setB(e.target.value)} size="sm" maxLength={200} />
      </>)}
      {recipe === 'thing.rename' && row && <Input label="New name" value={a} onChange={(e) => setA(e.target.value)} size="sm" maxLength={200} />}
      {recipe === 'scene.note' && row && <Textarea label="Note" value={a} onChange={(e) => setA(e.target.value)} maxLength={5000} />}
      {recipe === 'day.add' && <Input label={`Date of day ${nextDay}`} type="date" value={a} onChange={(e) => setA(e.target.value)} size="sm" />}
      {recipe === 'day.move' && row && <Input label="New date" type="date" value={a} onChange={(e) => setA(e.target.value)} size="sm" />}
      {recipe === 'element.add' && (<>
        <Input label="Name" value={b} onChange={(e) => setB(e.target.value)} size="sm" maxLength={120} />
        {read && !cats.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>This project has no breakdown categories yet, so an element can’t be added here.</p>}
        {cats.length > 0 && (
          <Select label="Category" value={row} onChange={(e) => setRow(e.target.value)} size="sm">
            <option value="">Choose a category</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
        )}
      </>)}
      {(recipe === 'element.add' || (recipe === 'element.status' && row)) && (
        <Select label="Status" value={a} onChange={(e) => setA(e.target.value)} size="sm">
          {STATUSES.map((x) => <option key={x.v} value={x.v}>{x.w}</option>)}
        </Select>
      )}
      {recipe === 'library.note' && (<>
        <Input label="Title" value={a} onChange={(e) => setA(e.target.value)} size="sm" maxLength={200} />
        <Textarea label="Note" value={b} onChange={(e) => setB(e.target.value)} maxLength={5000} />
      </>)}
      {recipe && <div><Button size="sm" onClick={() => void add()} isLoading={busy} disabled={!ready}>Add to draft</Button></div>}
    </div>
  );
}
