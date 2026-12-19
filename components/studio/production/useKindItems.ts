'use client';

// The rows of one open kind (`project_items`) for a finishing tool: add, change and remove, each telling the person when it fails.
import { useCallback, useMemo } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { undoableDelete } from '@/lib/os/undo-rows';
import { addItem, removeItem, saveItem, useItems, type ProjectItem } from '@/lib/film/items';
import type { Fields } from '@/lib/os/kinds';
import { useStudio } from '../StudioContext';

export function useKindItems(kind: string) {
  const { project } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const items = useItems(project.id);
  const { upsertLocal, removeLocal } = items;
  const rows = useMemo(() => items.rows.filter((r) => r.kind === kind), [items.rows, kind]);
  const nextOrder = () => Math.max(-1, ...rows.map((r) => r.sort_order)) + 1;

  const add = useCallback(async (label: string, fields: Fields = {}): Promise<boolean> => {
    const res = await addItem(project.id, kind, label, fields, nextOrder());
    if ('error' in res) { toast(`Could not add it: ${res.error}`, 'error'); return false; }
    upsertLocal(res.item);
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, kind, rows, upsertLocal, toast]);

  const addMany = useCallback(async (list: Array<{ label: string; fields: Fields }>): Promise<number> => {
    let n = 0; let order = nextOrder();
    for (const p of list) {
      const res = await addItem(project.id, kind, p.label, p.fields, order++);
      if ('error' in res) { toast(`Added ${n} of ${list.length}; then: ${res.error}`, 'error'); return n; }
      upsertLocal(res.item); n++;
    }
    return n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, kind, rows, upsertLocal, toast]);

  const change = useCallback(async (row: ProjectItem, patch: { label?: string; fields?: Fields }): Promise<boolean> => {
    const before = row;
    upsertLocal({ ...row, ...(patch.label !== undefined ? { label: patch.label } : {}), ...(patch.fields ? { fields: patch.fields } : {}) });
    const err = await saveItem(row.id, patch);
    if (err) { upsertLocal(before); toast(`Could not save: ${err}`, 'error'); return false; }
    return true;
  }, [upsertLocal, toast]);

  const remove = useCallback(async (row: ProjectItem, what: string): Promise<void> => {
    if (!await confirm({ title: `Remove “${row.label}”?`, message: `This ${what} is removed for everyone on the project. Ctrl/⌘ Z brings it back.`, confirmLabel: 'Remove' })) return;
    try {
      await undoableDelete({ label: `Removed “${row.label}”`, sources: [
          { table: 'project_items', column: 'id', value: row.id },
          { table: 'links', column: 'from_entity', value: row.id, orderBy: 'to_entity' },
          { table: 'links', column: 'to_entity', value: row.id, orderBy: 'from_entity' },
        ], remove: async () => { const err = await removeItem(row.id); if (err) throw new Error(err); }, after: () => upsertLocal(row), redoAfter: () => removeLocal(row.id) });
    } catch (e) { toast(`Could not remove it: ${e instanceof Error ? e.message : 'try again'}`, 'error'); return; }
    removeLocal(row.id);
  }, [confirm, removeLocal, upsertLocal, toast]);

  return { rows, status: items.status, reload: items.reload, add, addMany, change, remove };
}
