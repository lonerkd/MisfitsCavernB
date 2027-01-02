'use client';

// "Add a change" on a draft (BACKLOG 3.88 slice 17): the common changes a person drafts, each offered only where the
// sandbox registry lets them write that table. A change is staged in the draft; nothing reaches the project until the
// draft is applied.
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { scenes, stage, things, versions, type RegistryTable } from '@/lib/drafts/api';
import { randomId } from '@/lib/drafts/ids';

type Recipe = 'thing.add' | 'thing.rename' | 'scene.note' | 'library.note';
const RECIPES: Array<{ id: Recipe; label: string; table: string; op: 'insert' | 'update' }> = [
  { id: 'thing.add', label: 'Add a thing', table: 'project_items', op: 'insert' },
  { id: 'thing.rename', label: 'Rename a thing', table: 'project_items', op: 'update' },
  { id: 'scene.note', label: 'Change a scene’s note', table: 'scenes', op: 'update' },
  { id: 'library.note', label: 'Add a Library note', table: 'media', op: 'insert' },
];

/** The recipes the registry allows: the table is registered and takes the operation. */
export function recipesFor(tables: readonly RegistryTable[]) {
  return RECIPES.filter((r) => tables.some((t) => t.table === r.table && t.ops.includes(r.op)));
}

export function AddChange({ projectId, sandboxId, tables, onStaged, onError }: {
  projectId: string; sandboxId: string; tables: readonly RegistryTable[];
  onStaged: () => void; onError: (e: unknown) => void;
}) {
  const offered = recipesFor(tables);
  const [recipe, setRecipe] = useState<Recipe | ''>('');
  const [rows, setRows] = useState<Array<{ id: string; label: string; note?: string | null }>>([]);
  const [row, setRow] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const read = recipe === 'thing.rename' ? things(projectId) : recipe === 'scene.note' ? scenes(projectId) : null;
    read?.then((r) => { if (alive) setRows(r); }).catch(onError);
    return () => { alive = false; };
  }, [recipe, projectId, onError]);
  const choose = (next: Recipe | '') => { setRecipe(next); setRow(''); setB(''); setRows([]); setA(next === 'thing.add' ? 'idea' : ''); };

  if (!offered.length) return null;
  const picked = rows.find((r) => r.id === row);

  const ready = recipe === 'thing.add' ? !!a.trim() && !!b.trim()
    : recipe === 'thing.rename' ? !!row && !!a.trim()
    : recipe === 'scene.note' ? !!row
    : recipe === 'library.note' ? !!b.trim() : false;

  const add = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      if (recipe === 'thing.add') {
        await stage(sandboxId, [{ table: 'project_items', op: 'insert', row_id: randomId(), patch: { kind: a.trim(), label: b.trim(), fields: {} } }]);
      } else if (recipe === 'library.note') {
        await stage(sandboxId, [{ table: 'media', op: 'insert', row_id: randomId(), patch: { kind: 'note', title: a.trim() || 'Note', notes: b.trim() } }]);
      } else {
        const table = recipe === 'thing.rename' ? 'project_items' : 'scenes';
        const [{ version }] = (await versions(sandboxId, table, [row])).items;
        const patch = recipe === 'thing.rename' ? { label: a.trim() } : { note: a.trim() || null };
        const base = recipe === 'thing.rename' ? { label: picked?.label ?? null } : { note: picked?.note ?? null };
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
      {(recipe === 'thing.rename' || recipe === 'scene.note') && (
        <Select label={recipe === 'scene.note' ? 'Scene' : 'Thing'} value={row} size="sm"
          onChange={(e) => { setRow(e.target.value); const r = rows.find((x) => x.id === e.target.value); setA(recipe === 'scene.note' ? (r?.note ?? '') : (r?.label ?? '')); }}>
          <option value="">{rows.length ? 'Choose one' : 'Reading…'}</option>
          {rows.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </Select>
      )}
      {recipe === 'thing.add' && (<>
        <Input label="Kind" value={a} onChange={(e) => setA(e.target.value)} size="sm" />
        <Input label="Name" value={b} onChange={(e) => setB(e.target.value)} size="sm" maxLength={200} />
      </>)}
      {recipe === 'thing.rename' && row && <Input label="New name" value={a} onChange={(e) => setA(e.target.value)} size="sm" maxLength={200} />}
      {recipe === 'scene.note' && row && <Textarea label="Note" value={a} onChange={(e) => setA(e.target.value)} maxLength={5000} />}
      {recipe === 'library.note' && (<>
        <Input label="Title" value={a} onChange={(e) => setA(e.target.value)} size="sm" maxLength={200} />
        <Textarea label="Note" value={b} onChange={(e) => setB(e.target.value)} maxLength={5000} />
      </>)}
      {recipe && <div><Button size="sm" onClick={() => void add()} isLoading={busy} disabled={!ready}>Add to draft</Button></div>}
    </div>
  );
}
