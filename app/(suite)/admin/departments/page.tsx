'use client';

// /admin/departments — which departments write which production record
// (public.production_record_departments, read by the database's own write rule).
// Admins change it without a deploy; records already saved are not touched.

import React, { useMemo, useState } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { loadCrafts, byDepartment } from '@/lib/crafts/crafts';
import { addRecordDepartment, listRecordDepartments, removeRecordDepartment } from '@/lib/supabase/admin-record-departments';
import { byKind, EVERY_KIND, MAPPED_KINDS } from '@/lib/admin/record-departments';
import { CatalogueFeed } from '@/components/admin/CatalogueFeed';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import s from './page.module.css';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const load = async () => {
  const [rows, crafts] = await Promise.all([listRecordDepartments(), loadCrafts(true)]);
  return { rows, departments: byDepartment(crafts).map((g) => g.department) };
};

export default function AdminDepartmentsPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const loaded = useLoad('admin-record-departments', load);
  const map = useMemo(() => byKind(loaded.data?.rows ?? []), [loaded.data]);
  const [busy, setBusy] = useState(false);
  const waiting = useLoadingHold(!loaded.data && !loaded.error);

  const change = async (run: () => Promise<string | null>, done: string) => {
    setBusy(true);
    const error = await run();
    setBusy(false);
    if (error) { toast(`Could not change it: ${error}`, 'error'); return; }
    toast(done, 'success');
    loaded.reload();
  };

  const remove = async (kind: string, label: string, department: string) => {
    if (!(await confirm({ title: `Remove ${department} from ${label.toLowerCase()}?`, message: 'Contributors in that department stop saving these. The owner and leads still can, and saved records stay.', confirmLabel: 'Remove' }))) return;
    await change(() => removeRecordDepartment({ kind, department }), `${department} removed from ${label.toLowerCase()}`);
  };

  return (
    <>
      <p className={s.lede}>Which departments can add and change each record on a production. The owner and leads write everything; anyone on the crew logs a safety concern; purchase orders and claims follow “Edit the budget”.</p>

      {loaded.error ? (
        <p role="alert" className={s.error}>Could not load the map. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>
      ) : waiting || !loaded.data ? (
        <SkeletonList label="Loading departments" rows={6} height={48} />
      ) : (
        <ul className={s.list}>
          {MAPPED_KINDS.map(({ kind, label }) => {
            const has = map.get(kind) ?? [];
            const free = loaded.data!.departments.filter((d) => !has.includes(d));
            return (
              <li key={kind} className={s.row} data-every={kind === EVERY_KIND || undefined} aria-label={label}>
                <h2 className={s.name}>{label}</h2>
                <ul className={s.tags}>
                  {has.map((d) => (
                    <li key={d} className={s.tag}>
                      {d}
                      <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={`Remove ${d} from ${label}`} onClick={() => void remove(kind, label, d)}><span aria-hidden>×</span></Button>
                    </li>
                  ))}
                  {!has.length && <li className={s.none}>No department of its own</li>}
                </ul>
                <Select size="sm" aria-label={`Add a department to ${label}`} value="" disabled={busy || !free.length}
                  onChange={(e) => { const department = e.target.value; if (department) void change(() => addRecordDepartment({ kind, department }), `${department} added to ${label.toLowerCase()}`); }}>
                  <option value="">Add department…</option>
                  {free.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
              </li>
            );
          })}
        </ul>
      )}
      <CatalogueFeed table="production_record_departments" label="Department map" />
    </>
  );
}
