'use client';

// /admin/budget-templates — the starting budgets the Budget offers
// (public.budget_templates). Admins add, change and remove them without a
// deploy; budgets already started from one keep their lines.

import React, { useMemo, useState } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { listBudgetTemplates } from '@/lib/supabase/budget-templates';
import { addTemplate, removeTemplate, saveTemplate } from '@/lib/supabase/admin-budget-templates';
import { templateTotal, type BudgetTemplate } from '@/lib/studio/budget-templates';
import { checkTemplate, emptyLine, MAX_TEMPLATE_LINES, type LineDraft, type TemplateDraft } from '@/lib/admin/template-check';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { Input } from '@/components/ui/Input';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import s from './page.module.css';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

type Line = LineDraft & { key: number };
type Editing = Omit<TemplateDraft, 'lines'> & { id: string | null; lines: Line[] };

let lineKey = 0;
const keyed = (l: LineDraft): Line => ({ ...l, key: ++lineKey });

export default function AdminBudgetTemplatesPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const loaded = useLoad('admin-budget-templates', listBudgetTemplates);
  const waiting = useLoadingHold(loaded.loading && !loaded.data);
  const rows = useMemo(() => loaded.data ?? [], [loaded.data]);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);

  const startNew = () => setEditing({ id: null, name: '', description: '', lines: [keyed(emptyLine())] });
  const startEdit = (t: BudgetTemplate) => setEditing({
    id: t.id, name: t.name, description: t.description,
    lines: t.lines.map((l) => keyed({ ...l, amount: String(l.amount) })),
  });

  const setLine = (key: number, patch: Partial<LineDraft>) =>
    setEditing((e) => e && { ...e, lines: e.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) });

  const save = async () => {
    if (!editing) return;
    const checked = checkTemplate(editing, rows.filter((r) => r.id !== editing.id).map((r) => r.name));
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    setBusy(true);
    const error = editing.id
      ? await saveTemplate(editing.id, checked.value)
      : await addTemplate(checked.value, (rows.length ? Math.max(...rows.map((r) => r.sort_order)) : -1) + 1);
    setBusy(false);
    if (error) { toast(`Could not save it: ${error}`, 'error'); return; }
    toast(`Saved ${checked.value.name}`, 'success');
    setEditing(null);
    loaded.reload();
  };

  const remove = async (t: BudgetTemplate) => {
    if (!(await confirm({ title: `Remove ${t.name}?`, message: 'Budgets already started from it keep their lines. It just stops being offered.', confirmLabel: 'Remove' }))) return;
    const error = await removeTemplate(t.id);
    if (error) { toast(`Could not remove it: ${error}`, 'error'); return; }
    toast(`Removed ${t.name}`, 'success');
    if (editing?.id === t.id) setEditing(null);
    loaded.reload();
  };

  return (
    <>
      <p className={s.lede}>The starting budgets a project can begin from, smallest first. Changing one never changes a budget already started from it.</p>

      {editing ? (
        <form className={s.form} aria-label={editing.id ? 'Edit template' : 'New template'} onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Input label="Name" value={editing.name} maxLength={40} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          <Input label="Description" value={editing.description} maxLength={200} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
          <ol className={s.lines}>
            {editing.lines.map((l, i) => (
              <li key={l.key} className={s.line} aria-label={`Line ${i + 1}`}>
                <Input size="sm" aria-label={`Line ${i + 1} group`} placeholder="Group" value={l.category} maxLength={60} onChange={(e) => setLine(l.key, { category: e.target.value })} />
                <Input size="sm" aria-label={`Line ${i + 1} name`} placeholder="Line" value={l.name} maxLength={120} onChange={(e) => setLine(l.key, { name: e.target.value })} />
                <Input size="sm" aria-label={`Line ${i + 1} amount`} placeholder="Amount" inputMode="decimal" value={l.amount} onChange={(e) => setLine(l.key, { amount: e.target.value })} />
                <DiscSwitch compact hideState label={`Line ${i + 1} above the line`} text="Above the line" on={l.above_the_line} onChange={(next) => setLine(l.key, { above_the_line: next })} />
                <Button type="button" variant="ghost" size="sm" aria-label={`Remove line ${i + 1}`} onClick={() => setEditing({ ...editing, lines: editing.lines.filter((x) => x.key !== l.key) })}>Remove</Button>
              </li>
            ))}
          </ol>
          <div className={s.actions}>
            <Button type="button" variant="ghost" size="sm" disabled={editing.lines.length >= MAX_TEMPLATE_LINES} onClick={() => setEditing({ ...editing, lines: [...editing.lines, keyed(emptyLine())] })}>Add line</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save template'}</Button>
            <Button type="button" variant="quiet" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className={s.actions}><Button type="button" onClick={startNew} disabled={!loaded.data}>New template</Button></div>
      )}

      {loaded.error ? (
        <p role="alert" className={s.error}>Could not load the templates. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>
      ) : waiting ? (
        <SkeletonList label="Loading budget templates" rows={4} height={56} />
      ) : rows.length === 0 ? (
        <p className={s.meta}>No templates yet. A project’s budget starts empty until you add one.</p>
      ) : (
        <ul className={s.list} aria-label="Budget templates">
          {rows.map((t) => (
            <li key={t.id} className={s.row}>
              <div className={s.what}>
                <div>{t.name} <span className={s.meta}>· {t.lines.length} lines · {templateTotal(t).toLocaleString()}</span></div>
                <div className={s.meta}>{t.description}</div>
              </div>
              <Button type="button" variant="ghost" size="sm" aria-label={`Edit ${t.name}`} onClick={() => startEdit(t)}>Edit</Button>
              <Button type="button" variant="danger" size="sm" aria-label={`Remove ${t.name}`} onClick={() => void remove(t)}>Remove</Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
