'use client';

// /admin/path — the Path's rules (public.path_rules): what proves each milestone, what each Guide step says, and how the
// brain words each need. They ship with the app (lib/os/rules); an admin changes one here and every project reads the
// change on its next page load, no deploy. A saved row holds only what differs from the shipped rule; putting the shipped
// rule back deletes the row. A rule can be switched off.. What a rule can read (the project's facts) is fixed in code.

import { CatalogueFeed } from '@/components/admin/CatalogueFeed';
import React, { useMemo, useState } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { loadRuleEdits, type RuleEdit } from '@/lib/supabase/admin-path';
import { MILESTONE_RULES } from '@/lib/os/rules/milestones';
import { NEED_RULES } from '@/lib/os/rules/needs';
import { STEPS } from '@/lib/guides/steps';
import { PHASES } from '@/lib/os/phases';
import { TOOLKITS } from '@/lib/roles/toolkit';
import { loadCapabilityCatalog } from '@/lib/roles/capabilities';
import { PathRuleRow } from '@/components/admin/PathRuleRow';
import { AddedMilestoneForm, AddedMilestoneRow, addedId } from '@/components/admin/AddedMilestone';
import { AddedNeedForm, AddedNeedRow } from '@/components/admin/AddedNeed';
import { addedMilestone, addedNeed, addedStep, isAddedMilestoneId, isAddedNeedId, isAddedStepId } from '@/lib/os/rules/check';
import { AddedStepForm, AddedStepRow, type StepChoices } from '@/components/admin/AddedStep';
import { WORKFLOWS } from '@/lib/guides/workflows';
import { resetRuleEdit, saveRuleEdit } from '@/lib/supabase/admin-path';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import type { Phase } from '@/lib/os/phases';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

type Tab = 'milestone' | 'step' | 'need';
const TABS: { id: Tab; label: string; blurb: string }[] = [
  { id: 'milestone', label: 'Milestones', blurb: 'What proves a project has got somewhere: when it counts as done, the words, and who usually does it.' },
  { id: 'step', label: 'Guide steps', blurb: 'The steps of every guide: the title, the hours, the words at each depth. A step that ticks itself follows its milestone. Add a step to put new work in every guide, or only in some.' },
  { id: 'need', label: 'What the project needs', blurb: 'How the island and the project page word what is missing, and who can act on it.' },
];
const CRAFTS = Object.keys(TOOLKITS).filter((c) => !['Client', 'Investor', 'Distributor or festival guest', 'Press', 'Multi-hyphenate', 'Other'].includes(c));

export default function AdminPathPage() {
  const loaded = useLoad('path-rules', loadRuleEdits);
  const waiting = useLoadingHold(loaded.loading && !loaded.data);
  const caps = useLoad('path-capabilities', loadCapabilityCatalog);
  const capabilities = useMemo(() => (caps.data?.defs ?? []).map((d) => d.key), [caps.data]);
  const [tab, setTab] = useState<Tab>('milestone');
  const edits = useMemo(() => new Map<string, RuleEdit>((loaded.data ?? []).map((e) => [e.key, e])), [loaded.data]);
  const edit = (kind: Tab, id: string) => edits.get(`${kind}:${id}`);
  const count = (kind: Tab) => (loaded.data ?? []).filter((e) => e.key.startsWith(`${kind}:`)).length;
  const { toast } = useToast();
  // Whole new milestones (`milestone:added-…`): read the same way every project reads them, so an unreadable one shows as such.
  const added = useMemo(() => (loaded.data ?? []).filter((e) => e.key.startsWith('milestone:') && isAddedMilestoneId(e.key.slice(10)))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((e) => ({ edit: e, rule: addedMilestone(e.key.slice(10), e.patch, { crafts: CRAFTS }) })), [loaded.data]);
  // Whole new Guide steps (`step:added-…`), read the same way.
  const addedSteps = useMemo(() => (loaded.data ?? []).filter((e) => e.key.startsWith('step:') && isAddedStepId(e.key.slice(5)))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((e) => ({ edit: e, step: addedStep(e.key.slice(5), e.patch) })), [loaded.data]);
  const stepChoices = useMemo<StepChoices>(() => ({
    milestones: [...MILESTONE_RULES.map((r) => ({ id: r.id, label: r.label })), ...added.flatMap((a) => a.rule.ok ? [{ id: a.rule.value.id, label: a.rule.value.label }] : [])],
    workflows: WORKFLOWS.map((w) => ({ id: w.id, label: w.label })),
  }), [added]);
  const [addingStep, setAddingStep] = useState<Phase | null>(null);
  const addStep = async (patch: Record<string, unknown>) => {
    const id = addedId(String(patch.title), [...Object.keys(STEPS), ...addedSteps.map((a) => a.edit.key.slice(5))]);
    setBusy(true);
    const error = await saveRuleEdit(`step:${id}`, patch, false);
    setBusy(false);
    if (error) { toast(`Could not add it: ${error}`, 'error'); return; }
    toast('Added. Every guide reads it from the next page load.', 'success');
    setAddingStep(null);
    loaded.reload();
  };
  // Whole new needs (`need:added-…`), read the same way.
  const addedNeeds = useMemo(() => (loaded.data ?? []).filter((e) => e.key.startsWith('need:') && isAddedNeedId(e.key.slice(5)))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((e) => ({ edit: e, need: addedNeed(e.key.slice(5), e.patch) })), [loaded.data]);
  const [addingNeed, setAddingNeed] = useState(false);
  const addNeed = async (patch: Record<string, unknown>) => {
    const id = addedId(String(patch.label), addedNeeds.map((a) => a.edit.key.slice(5)));
    setBusy(true);
    const error = await saveRuleEdit(`need:${id}`, patch, false);
    setBusy(false);
    if (error) { toast(`Could not add it: ${error}`, 'error'); return; }
    toast('Added. Every project reads it from the next page load.', 'success');
    setAddingNeed(false);
    loaded.reload();
  };
  const [adding, setAdding] = useState<Phase | null>(null);
  const [busy, setBusy] = useState(false);
  const add = async (patch: Record<string, unknown>) => {
    const id = addedId(String(patch.label), [...MILESTONE_RULES.map((r) => r.id), ...added.map((a) => a.edit.key.slice(10))]);
    setBusy(true);
    const error = await saveRuleEdit(`milestone:${id}`, patch, false);
    setBusy(false);
    if (error) { toast(`Could not add it: ${error}`, 'error'); return; }
    toast('Added. Every project reads it from the next page load.', 'success');
    setAdding(null);
    loaded.reload();
  };
  const dropUnreadable = async (key: string) => {
    const error = await resetRuleEdit(key);
    if (error) { toast(`Could not delete it: ${error}`, 'error'); return; }
    toast('Deleted', 'success');
    loaded.reload();
  };

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 16px', maxWidth: '64ch' }}>
        The rules that decide what a project does next. A change applies to every project on its next page load. A rule you have not edited follows the shipped one, and “Put the shipped rule back” undoes an edit. A milestone or Guide step you add sits after the shipped ones of its phase; a milestone reads the same project facts they do, and a step ticks itself when the milestone it follows is done or is ticked by hand. A need you add shows on a project until its “done when” is met.
      </p>
      <div role="tablist" aria-label="Kinds of rule" style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            style={{ padding: '6px 12px', borderRadius: 9999, border: '1px solid rgba(var(--ink-rgb), 0.2)', background: tab === t.id ? 'rgba(var(--ink-rgb), 0.12)' : 'transparent', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 13 }}>
            {t.label}{count(t.id) > 0 ? ` · ${count(t.id)} edited` : ''}
          </button>
        ))}
      </div>
      <p style={{ color: 'var(--fg-muted)', fontSize: 13, margin: '0 0 16px', maxWidth: '64ch' }}>{TABS.find((t) => t.id === tab)!.blurb}</p>

      {loaded.error ? (
        <p role="alert" style={{ color: 'var(--danger)' }}>Could not load the rules. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>
      ) : waiting ? (
        <SkeletonList label="Loading the path rules" rows={5} height={44} />
      ) : tab === 'milestone' ? (
        PHASES.map((p) => (
          <section key={p.id} aria-label={p.label} style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 14, color: 'var(--fg-muted)', margin: '0 0 8px', fontWeight: 700 }}>{p.label}</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
              {MILESTONE_RULES.filter((r) => r.stage === p.id).map((r) => (
                <PathRuleRow key={`${r.id}:${edit('milestone', r.id)?.updated_at ?? 'shipped'}`} kind="milestone" id={r.id} name={edit('milestone', r.id)?.patch.label as string ?? r.label} shipped={{ label: r.label, hint: r.hint, crafts: r.crafts, done: r.done, applies: r.applies }}
                  edit={edit('milestone', r.id)} crafts={CRAFTS} capabilities={capabilities} onChanged={loaded.reload} />
              ))}
              {added.filter((a) => (a.rule.ok ? a.rule.value.stage : (a.edit.patch.stage ?? 'development')) === p.id).map((a) => a.rule.ok ? (
                <AddedMilestoneRow key={`${a.edit.key}:${a.edit.updated_at}`} rule={a.rule.value} edit={a.edit} crafts={CRAFTS} onChanged={loaded.reload} />
              ) : (
                <li key={a.edit.key} role="alert" style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: 'var(--danger)' }}>An added milestone that cannot be read, so projects ignore it: {a.rule.error}</span>
                  <Button type="button" variant="ghost" onClick={() => void dropUnreadable(a.edit.key)}>Delete</Button>
                </li>
              ))}
            </ul>
            {adding === p.id ? (
              <AddedMilestoneForm stage={p.id} crafts={CRAFTS} busy={busy} onSave={(patch) => void add(patch)} onCancel={() => setAdding(null)} />
            ) : (
              <Button type="button" variant="quiet" size="sm" style={{ marginTop: 8 }} onClick={() => setAdding(p.id)}>+ Add a milestone to {p.label}</Button>
            )}
          </section>
        ))
      ) : tab === 'step' ? (
        PHASES.map((p) => (
          <section key={p.id} aria-label={p.label} style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 14, color: 'var(--fg-muted)', margin: '0 0 8px', fontWeight: 700 }}>{p.label}</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
              {Object.values(STEPS).filter((s) => s.phase === p.id).map((s) => (
                <PathRuleRow key={`${s.id}:${edit('step', s.id)?.updated_at ?? 'shipped'}`} kind="step" id={s.id} name={edit('step', s.id)?.patch.title as string ?? s.title} shipped={{ title: s.title, hours: s.hours, text: s.text }}
                  edit={edit('step', s.id)} crafts={CRAFTS} capabilities={capabilities} onChanged={loaded.reload} />
              ))}
              {addedSteps.filter((a) => (a.step.ok ? a.step.value.phase : (a.edit.patch.phase ?? 'development')) === p.id).map((a) => a.step.ok ? (
                <AddedStepRow key={`${a.edit.key}:${a.edit.updated_at}`} step={a.step.value} edit={a.edit} choices={stepChoices} onChanged={loaded.reload} />
              ) : (
                <li key={a.edit.key} role="alert" style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: 'var(--danger)' }}>An added step that cannot be read, so guides ignore it: {a.step.error}</span>
                  <Button type="button" variant="ghost" onClick={() => void dropUnreadable(a.edit.key)}>Delete</Button>
                </li>
              ))}
            </ul>
            {addingStep === p.id ? (
              <AddedStepForm phase={p.id} choices={stepChoices} busy={busy} onSave={(patch) => void addStep(patch)} onCancel={() => setAddingStep(null)} />
            ) : (
              <Button type="button" variant="quiet" size="sm" style={{ marginTop: 8 }} onClick={() => setAddingStep(p.id)}>+ Add a step to {p.label}</Button>
            )}
          </section>
        ))
      ) : (
        <>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          {NEED_RULES.map((r) => (
            <PathRuleRow key={`${r.reader}:${edit('need', r.reader)?.updated_at ?? 'shipped'}`} kind="need" id={r.reader} name={`${edit('need', r.reader)?.patch.label as string ?? r.label} · ${r.reader}`} shipped={{ label: r.label, capability: r.capability }}
              edit={edit('need', r.reader)} crafts={CRAFTS} capabilities={capabilities} onChanged={loaded.reload} />
          ))}
          {addedNeeds.map((a) => a.need.ok ? (
            <AddedNeedRow key={`${a.edit.key}:${a.edit.updated_at}`} need={a.need.value} edit={a.edit} capabilities={capabilities} onChanged={loaded.reload} />
          ) : (
            <li key={a.edit.key} role="alert" style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, color: 'var(--danger)' }}>An added need that cannot be read, so projects ignore it: {a.need.error}</span>
              <Button type="button" variant="ghost" onClick={() => void dropUnreadable(a.edit.key)}>Delete</Button>
            </li>
          ))}
        </ul>
        {addingNeed ? (
          <AddedNeedForm capabilities={capabilities} busy={busy} onSave={(patch) => void addNeed(patch)} onCancel={() => setAddingNeed(false)} />
        ) : (
          <Button type="button" variant="quiet" size="sm" style={{ marginTop: 8 }} onClick={() => setAddingNeed(true)}>+ Add a need</Button>
        )}
        </>
      )}
      <CatalogueFeed table="path_rules" label="Path" />
    </>
  );
}
