'use client';

import { Button } from '@/components/ui/Button';
import { DiscSwitch, SteppedDisc } from '@/components/ui/DiscSwitch';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import * as hub from '@/lib/supabase/project-hub';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { undoableDelete } from '@/lib/os/undo-rows';
import { putBackAt } from '@/lib/os/undo-list';
import { DEAL_COPY, DEAL_KINDS, DEAL_STATUSES, dealList, dealWatch, deliverySummary, financingTotal, type Deal, type DealKind } from '@/lib/projects/deals';
import { festivalDeadline } from '@/lib/projects/festival-deadline';
import { FESTIVAL_FEES_CATEGORY, festivalFeeLinePlan, festivalFees, submissionUrl } from '@/lib/projects/festival-fees';
import { PHASES } from '@/lib/os/phases';
import { SKIPPABLE, setLabel, setSkipped, toStageOverrides, type StageOverrides } from '@/lib/os/stages';
import { patchProjectSettings } from '@/lib/supabase/progress';
import { PackPicker } from './PackPicker';
import { PathPicker } from './PathPicker';
import { toProjectPath, type ProjectPath } from '@/lib/os/project-path';
import { getProductionData, type BudgetRow, type CrewRow, type FestivalRow, type PortfolioRow, type TaskRow, type TimelineRow } from '@/lib/supabase/project-hub';
import { notify } from '@/lib/supabase/notifications';
import type { ProjectSettings } from '@/lib/types/settings';
import { SCRIPT_FORMAT_LABELS } from '@/lib/types/settings';
import { SCRIPT_FORMATS, type ScriptFormat } from '@/lib/formats/script-formats';
import { awaitOSUser } from '@/lib/os';
import { announceProgressChange } from '@/lib/supabase/progress';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { setCrewCraft } from '@/lib/supabase/crew-management';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from '@/components/roles/NeedsCapability';
import { useEntities, syncMentions } from '@/lib/film/links';
import { MentionInput, MentionText } from '@/components/film/Mentions';
import { mentionablePeople, newlyMentionedPeople, plain } from '@/lib/film/mentions';
import { tint } from '@/lib/util/color';

const FESTIVAL_STATUSES: FestivalRow['status'][] = ['planned', 'submitted', 'accepted', 'rejected'];
const FESTIVAL_STATUS_COLOR: Record<FestivalRow['status'], string> = {
  planned: '#6b7280', submitted: 'var(--warn)', accepted: 'var(--ok)', rejected: 'var(--danger)',
};

const MINI_INPUT: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 4, padding: '2px 4px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', colorScheme: 'dark' };

/** Everything the production manager shows. */
async function fetchProjectPage(projectId: string) {
  return getProductionData(projectId);
}

export function ProductionManager({ projectId, projectTitle, accent, rawAccent, isOwner, visibility, canPitch = true }: { projectId: string; projectTitle: string; accent: string; rawAccent?: string | null; isOwner: boolean; visibility?: string | null; /** False for a notes project with no pitch board: Studio has no Pitch section to link to. */ canPitch?: boolean }) {
  const { toast } = useToast();
  const confirmDialog = useConfirm();
  // Tints mix from the accent as the owner chose it, never from `accent`
  // itself: that string is readable() output (a light-dark() pair), and an
  // alpha suffixed onto it is invalid CSS — the buttons rendered untinted.
  const tintBase = rawAccent || 'var(--accent)';
  const entities = useEntities(projectId);
  const [userId, setUserId] = useState<string | null>(null);
  const [capsAttempt, setCapsAttempt] = useState(0);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [budget, setBudget] = useState<BudgetRow[]>([]);
  const [timeline, setTimeline] = useState<TimelineRow[]>([]);
  const [crew, setCrew] = useState<CrewRow[]>([]);
  const [owner, setOwner] = useState<{ id: string; username: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);


  const [portfolio, setPortfolio] = useState<PortfolioRow[]>([]);
  const [settings, setSettings] = useState<ProjectSettings>({ modules: { scriptos: true, studio: true, lounge: true, portfolio: true, distribution: true } });
  const [festivals, setFestivals] = useState<FestivalRow[]>([]);

  // Every write bumps this. A load that a write overtook would put back the
  // list from before it (a task added while the panel was still loading
  // vanished), so such a load is dropped and asked again.
  const writes = useRef(0);
  const load = React.useCallback((): Promise<void> => {
    const run = (): Promise<void> => {
      const at = writes.current;
      return fetchProjectPage(projectId).then((d) => {
        if (writes.current !== at) return run();
        setTasks(d.tasks);
        setBudget(d.budget);
        setTimeline(d.timeline);
        setCrew(d.crew);
        setPortfolio(d.portfolio);
        if (d.settings) setSettings(d.settings);
        setFestivals(d.festivals);
        setOwner(d.owner);
      }, (e: { message?: string }) => setErr(e?.message || 'Could not load the production details.'));
    };
    return run();
  }, [projectId]);

  useEffect(() => {
    awaitOSUser().then((user) => setUserId(user?.id ?? null));
    load();
  }, [load]);

  // Tasks, budget, crew and festivals count toward the phase milestones.
  const progressKey = `${tasks.map(t => (t.completed ? 1 : 0)).join('')}|${budget.length}|${crew.length}|${festivals.map(f => f.status).join(',')}`;
  useEffect(() => { announceProgressChange(projectId); }, [projectId, progressKey]);

  // A write's failure, shown above the panel (null when it worked).
  const attempt = async (write: () => Promise<unknown>): Promise<boolean> => {
    writes.current += 1;
    try { await write(); return true; }
    catch (e) { setErr((e as { message?: string })?.message || 'That did not save.'); return false; }
  };

  // Who a task can go to, and who can be @mentioned in one: the owner and the crew.
  const people = [
    ...(owner ? [owner] : []),
    ...crew.filter(c => c.user_id !== owner?.id).map(c => ({ id: c.user_id, username: c.profiles?.username || 'Crew' })),
  ];
  // A mention tells the person the task's words, so it reaches only those who can read the project (never crew of a private project,
  // never someone invited and not yet confirmed): see mentionablePeople.
  const mentioned = mentionablePeople(owner ? { id: owner.id, username: owner.username } : null, crew.map(c => ({ user_id: c.user_id, status: c.status, username: c.profiles?.username || 'Crew' })), visibility);
  const mentionable = mentioned.map(p => ({ id: p.id, label: p.username }));
  const peopleIds = mentioned.map(p => p.id);
  // A person mentioned in a task is told (once: saving the same text again tells nobody); a person is not a graph link.
  const tellMentioned = async (before: string, after: string, verb: string) => {
    const ids = newlyMentionedPeople(before, after, peopleIds);
    if (!ids.length) return;
    const me = people.find(p => p.id === userId)?.username || 'Someone';
    const results = await Promise.all(ids.map(id => notify(id, { type: 'mention', title: `${me} mentioned you in a task`, body: `${plain(after)} · ${projectTitle}`, link: `/projects/${projectId}` }, userId)));
    const failed = results.flatMap((e, i) => (e ? [{ name: people.find(p => p.id === ids[i])?.username || 'someone', e }] : []));
    if (failed.length) toast(`The task was ${verb}, but ${failed.map(f => f.name).join(', ')} wasn’t told about the mention: ${failed[0].e}`, 'error');
  };

  const addTask = async (title: string) => {
    let row: TaskRow | undefined;
    if (await attempt(async () => { row = await hub.addTask(projectId, title); })) {
      setTasks(p => [...p, row!]);
      // A task is its own entity (written by a trigger); what it mentions becomes links, and the people in it are told.
      if (title.includes('@[')) {
        const problem = await syncMentions(projectId, row!.id, title, peopleIds);
        if (problem) toast(`The task was added, but its mentions weren’t saved: ${problem}`, 'error');
        await tellMentioned('', title, 'added');
      }
    }
  };
  const toggleTask = async (t: TaskRow) => {
    setTasks(p => p.map(x => x.id === t.id ? { ...x, completed: !t.completed } : x));
    const origin = undoOrigin();
    if (!await attempt(() => hub.updateTask(t.id, { completed: !t.completed }))) { setTasks(p => p.map(x => x.id === t.id ? { ...x, completed: t.completed } : x)); return; }
    pushUndo(t.completed ? 'Task marked open again' : 'Task marked done', async () => {
      await hub.updateTask(t.id, { completed: t.completed });
      setTasks(p => p.map(x => x.id === t.id ? { ...x, completed: t.completed } : x));
    }, origin, undefined, async () => {
      await hub.updateTask(t.id, { completed: !t.completed });
      setTasks(p => p.map(x => x.id === t.id ? { ...x, completed: !t.completed } : x));
    });
  };
  const setTaskField = async (t: TaskRow, patch: Partial<Pick<TaskRow, 'assigned_to' | 'due_date'>>) => {
    setTasks(p => p.map(x => x.id === t.id ? { ...x, ...patch } : x));
    const origin = undoOrigin();
    if (!await attempt(() => hub.updateTask(t.id, patch))) { setTasks(p => p.map(x => x.id === t.id ? t : x)); return; }
    pushUndo('Task changed', async () => {
      const back = Object.fromEntries(Object.keys(patch).map((k) => [k, t[k as keyof typeof patch]])) as Partial<Pick<TaskRow, 'assigned_to' | 'due_date'>>;
      await hub.updateTask(t.id, back);
      setTasks(p => p.map(x => x.id === t.id ? { ...x, ...back } : x));
    }, origin, undefined, async () => {
      await hub.updateTask(t.id, patch);
      setTasks(p => p.map(x => x.id === t.id ? { ...x, ...patch } : x));
    });
    if (patch.assigned_to && patch.assigned_to !== t.assigned_to) {
      const notifyError = await notify(patch.assigned_to, { type: 'task', title: `You were assigned “${plain(t.title)}”`, body: projectTitle, link: `/projects/${projectId}` }, userId);
      if (notifyError) toast(`Saved, but the person assigned wasn’t notified: ${notifyError}`, 'error');
    }
  };
  const [editingTask, setEditingTask] = useState<string | null>(null);
  // Edit a task's text: the mentions in it are re-linked (new ones added, dropped ones removed).
  const saveTaskTitle = async (t: TaskRow, title: string) => {
    const next = title.trim();
    if (!next) { toast('A task needs some text. Delete it instead if it is not needed.', 'error'); return; }
    if (next === t.title) { setEditingTask(null); return; }
    if (!await attempt(() => hub.updateTask(t.id, { title: next }))) return;
    setTasks(p => p.map(x => x.id === t.id ? { ...x, title: next } : x));
    setEditingTask(null);
    const problem = await syncMentions(projectId, t.id, next, peopleIds);
    if (problem) toast(`The task was changed, but its mentions weren’t saved: ${problem}`, 'error');
    await tellMentioned(t.title, next, 'changed');
  };
  const delTask = async (id: string) => {
    const prev = tasks;
    const gone = tasks.find(x => x.id === id);
    setTasks(p => p.filter(x => x.id !== id));
    if (!await attempt(() => undoableDelete({ label: `Deleted the task “${plain(gone?.title ?? '')}”`, sources: [{ table: 'project_tasks', column: 'id', value: id }], remove: () => hub.deleteTask(id), after: load, redoAfter: load }))) setTasks(prev);
  };

  const addTimeline = async (title: string, start: string, end: string) => {
    let row: TimelineRow | undefined;
    if (await attempt(async () => { row = await hub.addMilestone(projectId, userId, title, start, end); })) setTimeline(p => [...p, row!]);
  };
  const delTimeline = async (id: string) => {
    const prev = timeline;
    const gone = timeline.find(x => x.id === id);
    setTimeline(p => p.filter(x => x.id !== id));
    if (!await attempt(() => undoableDelete({ label: `Deleted the milestone “${gone?.title ?? ''}”`, sources: [{ table: 'timeline_items', column: 'id', value: id }], remove: () => hub.deleteMilestone(id), after: load, redoAfter: load }))) setTimeline(prev);
  };

  const addCrew = async (username: string, craft: string | null) => {
    let result: 'added' | 'no-user' = 'no-user';
    if (!await attempt(async () => { result = await hub.addCrewByUsername(projectId, username, craft); })) return;
    if (result === 'no-user') return setErr(`No user "${username}"`);
    setErr(null);
    load();
  };
  // The owner changes what someone does on the project right from this panel.
  const changeCrewCraft = async (c: CrewRow, craft: string | null) => {
    if (!userId) return;
    if (await attempt(async () => { await setCrewCraft(projectId, c.user_id, craft, userId, (reason) => toast(`Saved, but they weren’t notified: ${reason}`, 'error')); })) load();
  };
  const delCrew = async (id: string) => {
    const gone = crew.find(x => x.id === id);
    const who = gone?.profiles?.username || 'this crew member';
    if (!await confirmDialog(`Remove ${who} from the project? Ctrl/⌘ Z brings them back with their crafts and rights.`)) return;
    const prev = crew;
    setCrew(p => p.filter(x => x.id !== id));
    // Their extra crafts and rights cascade with the row: keep this project's, put back with them.
    const mine = gone ? [
      { table: 'project_crew_crafts', column: 'user_id', fromTable: 'project_crew', fromColumn: 'user_id', and: { project_id: projectId } },
      { table: 'crew_capability_overrides', column: 'user_id', fromTable: 'project_crew', fromColumn: 'user_id', and: { project_id: projectId } },
    ] : [];
    if (!await attempt(() => undoableDelete({ label: `Removed ${who} from the crew`, sources: [{ table: 'project_crew', column: 'id', value: id }, ...mine], remove: () => hub.removeCrewRow(id), after: load, redoAfter: load }))) setCrew(prev);
  };

  const saveSettings = async (next: ProjectSettings) => {
    const prev = settings;
    setSettings(next);
    if (!await attempt(() => hub.saveProjectSettings(projectId, next))) setSettings(prev);
  };
  const stages = toStageOverrides(settings.stages);
  const saveStages = async (next: StageOverrides) => {
    const prev = settings;
    setSettings({ ...settings, stages: next });
    if (!await attempt(() => patchProjectSettings(projectId, { stages: next }))) setSettings(prev);
  };
  const savePath = async (next: ProjectPath) => {
    const prev = settings;
    setSettings({ ...settings, path: next });
    if (!await attempt(() => patchProjectSettings(projectId, { path: next }))) setSettings(prev);
  };
  const savePacks = async (next: string[]) => {
    const prev = settings;
    setSettings({ ...settings, packs: next });
    if (!await attempt(() => patchProjectSettings(projectId, { packs: next }))) setSettings(prev);
  };
  const setDefaultFormat = (format: ScriptFormat | '') => {
    saveSettings({ ...settings, defaultScriptFormat: format || undefined });
  };
  const toggleModule = (key: keyof ProjectSettings['modules']) => {
    saveSettings({ ...settings, modules: { ...settings.modules, [key]: !settings.modules[key] } });
  };

  // Festivals live in one jsonb column: write the whole list, roll back on failure.
  const saveFestivals = async (next: FestivalRow[]) => {
    const prev = festivals;
    setFestivals(next);
    if (!await attempt(() => hub.saveFestivals(projectId, next))) setFestivals(prev);
  };
  const addFestival = (name: string, deadline: string, fee: string, link: string) => {
    if (!name.trim()) return;
    const amount = Number(fee);
    const url = submissionUrl(link);
    if (link.trim() && !url) { setErr('That submission link is not a web address, so nothing was saved. Try a link like filmfreeway.com/…'); return; }
    saveFestivals([...festivals, { id: crypto.randomUUID(), name: name.trim(), deadline: deadline || undefined, status: 'planned', ...(fee !== '' && Number.isFinite(amount) && amount >= 0 ? { fee: amount } : {}), ...(url ? { url } : {}) }]);
  };
  // The fees on the tracker as one budget line, made or brought up to date on the owner's say-so (the budget is real money, not a mirror).
  const fees = festivalFees(festivals);
  const feeLines = budget.filter((b) => b.category === FESTIVAL_FEES_CATEGORY);
  const feeLine = feeLines[0];
  const feePlan = festivalFeeLinePlan(budget, fees.total);
  const feeLineStale = feePlan.create ? fees.total > 0 : feePlan.update.length > 0;
  const pushFees = async () => {
    let row: BudgetRow | undefined;
    const ok = await attempt(async () => {
      if (feePlan.create) row = await hub.addBudgetItem(projectId, userId, FESTIVAL_FEES_CATEGORY, fees.total);
      else for (const u of feePlan.update) await hub.setBudgetAmount(u.id, u.amount);
    });
    if (!ok) return;
    setBudget((p) => row ? [...p, row] : p.map((b) => {
      const u = feePlan.update.find((x) => x.id === b.id);
      return u ? { ...b, amount: u.amount } : b;
    }));
    toast(`Budget line “${FESTIVAL_FEES_CATEGORY}” is $${fees.total.toLocaleString()}`, 'success');
  };
  const setFestivalStatus = (id: string, status: FestivalRow['status']) =>
    saveFestivals(festivals.map(f => f.id === id ? { ...f, status } : f));
  const delFestival = async (id: string) => {
    const at = festivals.findIndex(f => f.id === id);
    const gone = festivals[at];
    if (!gone || !await confirmDialog(`Remove the ${gone.name} submission? Ctrl/⌘ Z brings it back.`)) return;
    const origin = undoOrigin();
    const prev = festivals;
    const next = festivals.filter(f => f.id !== id);
    setFestivals(next);
    if (!await attempt(() => hub.saveFestivals(projectId, next))) { setFestivals(prev); return; }
    pushUndo(`Removed the ${gone.name} submission`, async () => {
      // Read the list as it is now, so an edit made since is kept.
      const back = putBackAt((await fetchProjectPage(projectId)).festivals, gone, at);
      writes.current += 1;
      await hub.saveFestivals(projectId, back);
      setFestivals(back);
    }, origin, undefined, async () => {
      const off = (await fetchProjectPage(projectId)).festivals.filter(f => f.id !== gone.id);
      writes.current += 1;
      await hub.saveFestivals(projectId, off);
      setFestivals(off);
    });
  };
  // A deal taken off one of the deal lists, put back on Undo into the list as it is now.
  const removeDeal = async (kind: DealKind, d: Deal) => {
    const list = dealList(settings, kind);
    const at = list.findIndex(x => x.id === d.id);
    const noun = kind === 'insurance' ? 'policy' : kind === 'financing' ? 'financing line' : 'distributor';
    if (at < 0 || !await confirmDialog(`Remove this ${noun}? Ctrl/⌘ Z brings it back.`)) return;
    const origin = undoOrigin();
    const prev = settings;
    const next = { ...settings, deals: { ...settings.deals, [kind]: list.filter(x => x.id !== d.id) } };
    setSettings(next);
    if (!await attempt(() => hub.saveProjectSettings(projectId, next))) { setSettings(prev); return; }
    pushUndo(`Removed a ${noun}`, async () => {
      const fresh = (await fetchProjectPage(projectId)).settings ?? next;
      const back = { ...fresh, deals: { ...fresh.deals, [kind]: putBackAt(dealList(fresh, kind), d, at) } };
      writes.current += 1;
      await hub.saveProjectSettings(projectId, back);
      setSettings(back);
    }, origin, undefined, async () => {
      const fresh = (await fetchProjectPage(projectId)).settings ?? next;
      const off = { ...fresh, deals: { ...fresh.deals, [kind]: dealList(fresh, kind).filter(x => x.id !== d.id) } };
      writes.current += 1;
      await hub.saveProjectSettings(projectId, off);
      setSettings(off);
    });
  };


  const totalBudget = budget.reduce((s, b) => s + Number(b.amount || 0) + Number(b.fringe_amount || 0), 0);

  return (
    <div style={{ marginTop: 40 }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', marginBottom: 14 }}>Production Management</div>
      {err && <div style={{ color: 'var(--danger)', fontFamily: 'var(--mono)', fontSize: 11, marginBottom: 12 }}>⚠ {err}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>

        <Panel title="Tasks" accent={accent}>
          {tasks.length === 0 && <Empty>No tasks yet</Empty>}
          {tasks.map(t => (
            <div key={t.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <Row>
              <button onClick={() => toggleTask(t)} aria-label="toggle" style={{ background: 'none', border: `1px solid ${t.completed ? 'var(--ok)' : 'rgba(var(--ink-rgb), 0.25)'}`, borderRadius: 4, width: 15, height: 15, cursor: 'pointer', color: 'var(--ok)', fontSize: 11, lineHeight: 1, flexShrink: 0 }}>{t.completed ? '✓' : ''}</button>
              {editingTask === t.id ? (
                <span style={{ flex: 1, minWidth: 0 }}>
                  <MentionInput entities={entities.rows} people={mentionable} initial={t.title} keep label={`Text of task ${plain(t.title)}`} submitLabel="Save task text" placeholder="Task…" onSubmit={(v) => void saveTaskTitle(t, v)}
                    style={{ background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '4px 6px', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, outline: 'none' }}
                    buttonStyle={{ flexShrink: 0, background: tint(tintBase, 10), border: `1px solid ${tint(tintBase, 25)}`, color: accent, borderRadius: 8, padding: '0 10px', cursor: 'pointer', fontSize: 11 }} />
                </span>
              ) : (
                <span style={{ flex: 1, minWidth: 0, fontSize: 11, color: t.completed ? 'var(--fg-dim)' : 'var(--fg)', textDecoration: t.completed ? 'line-through' : 'none' }}><MentionText text={t.title} projectId={projectId} entities={entities.rows} people={mentionable} /></span>
              )}
              <Button type="button" onClick={() => setEditingTask(editingTask === t.id ? null : t.id)} aria-label={editingTask === t.id ? `Cancel editing ${plain(t.title)}` : `Edit ${plain(t.title)}`} variant="ghost" size="sm">{editingTask === t.id ? 'Cancel' : 'Edit'}</Button>
              <Link href={`/studio?project=${projectId}&card=${t.id}`} aria-label={`Open the card for ${plain(t.title)}`} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--violet)', textDecoration: 'underline', flexShrink: 0 }}>Card</Link>
              <DelBtn onClick={() => delTask(t.id)} />
            </Row>
            <div style={{ display: 'flex', gap: 6, paddingLeft: 23 }}>
                <input
                  type="date"
                  value={t.due_date ?? ''}
                  onChange={e => setTaskField(t, { due_date: e.target.value || null })}
                  aria-label={`Due date for ${plain(t.title)}`}
                  title="Due date"
                  style={{ ...MINI_INPUT, width: 104, color: !t.completed && t.due_date && t.due_date < new Date().toISOString().slice(0, 10) ? '#ff6b6b' : 'var(--fg-dim)' }}
                />
                <select
                  value={t.assigned_to ?? ''}
                  onChange={e => setTaskField(t, { assigned_to: e.target.value || null })}
                  aria-label={`Assignee for ${plain(t.title)}`}
                  style={{ ...MINI_INPUT, width: 92 }}
                >
                  <option value="">Unassigned</option>
                  {people.map(p => <option key={p.id} value={p.id}>{p.username}</option>)}
                </select>
            </div>
            </div>
          ))}
          <MentionInput
            entities={entities.rows}
            people={mentionable}
            placeholder="Add a task… (type @ to mention)"
            label="Add a task (type @ to mention a scene, person or file)"
            onSubmit={(v) => void addTask(v)}
            style={{ background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '6px 8px', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, outline: 'none' }}
            buttonStyle={{ flexShrink: 0, background: tint(tintBase, 10), border: `1px solid ${tint(tintBase, 25)}`, color: accent, borderRadius: 8, padding: '0 12px', cursor: 'pointer', fontSize: 14, lineHeight: 1 }}
          />
        </Panel>

        <Panel title="Budget" accent={accent} headerRight={totalBudget > 0 ? `$${totalBudget.toLocaleString()}` : undefined}>
          <BudgetGate key={capsAttempt} projectId={projectId} isOwner={isOwner} budgetCount={budget.length} onRetry={() => setCapsAttempt(a => a + 1)} />
        </Panel>

        <Panel title="Timeline" accent={accent}>
          {timeline.length === 0 && <Empty>No milestones</Empty>}
          {timeline.map(tl => (
            <Row key={tl.id}>
              <span style={{ flex: 1, fontSize: 11 }}>{tl.title}</span>
              {tl.start_date && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{new Date(tl.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
              <DelBtn onClick={() => delTimeline(tl.id)} />
            </Row>
          ))}
          <AddForm placeholder="Milestone" fields={['text', 'date', 'date']} dateLabels={['Start', 'End']} onSubmit={(v) => v[0] && addTimeline(v[0], v[1], v[2])} accent={accent} rawAccent={rawAccent} />
        </Panel>

        <Panel title="Crew" accent={accent}>
          {crew.length === 0 && <Empty>No crew yet</Empty>}
          {crew.map(c => (
            <Row key={c.id}>
              <span style={{ flex: 1, fontSize: 11 }}>{c.profiles?.username || 'Unknown'}</span>
              {isOwner
                ? <div style={{ width: 170 }}><CraftPicker label={`${c.profiles?.username || 'Their'} craft`} value={c.craft} onChange={(craft) => void changeCrewCraft(c, craft)} placeholder={c.role === 'lead' ? 'Lead' : 'Set craft'} noneLabel="No craft" /></div>
                : <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{c.craft || (c.role === 'lead' ? 'Lead' : 'Crew')}</span>}
              {isOwner && <DelBtn onClick={() => delCrew(c.id)} />}
            </Row>
          ))}
          {isOwner && <AddCrewForm accent={accent} rawAccent={rawAccent} onAdd={addCrew} />}
        </Panel>

        <Panel title="Portfolio" accent={accent}>
          {portfolio.length === 0 ? (
            <>
              <Empty>No pitch board yet</Empty>
              {canPitch && <Link href={`/studio?project=${projectId}&tab=library&section=pitch`} style={{ marginTop: 4, width: '100%', boxSizing: 'border-box', display: 'block', textAlign: 'center', textDecoration: 'none', background: 'rgba(var(--violet-rgb), 0.12)', border: '1px solid rgba(var(--violet-rgb), 0.3)', color: 'var(--violet)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
                ✦ BUILD PITCH BOARD
              </Link>}
            </>
          ) : (
            portfolio.map(p => (
              <Row key={p.id}>
                <span style={{ flex: 1, fontSize: 11 }}>{p.title}</span>
                {canPitch && <Link href={`/studio?project=${projectId}&tab=library&section=pitch`} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: accent, textDecoration: 'none' }}>EDIT BOARD</Link>}
                <Link href={`/p/${p.share_token}`} aria-label="view" style={{ color: 'var(--fg-dim)', display: 'flex' }}><ExternalLink size={12} /></Link>
              </Row>
            ))
          )}
        </Panel>

        <Panel title="Festival Submissions" accent={accent} headerRight={fees.counted > 0 ? `fees $${fees.total.toLocaleString()}` : undefined}>
          {festivals.length === 0 && <Empty>No submissions tracked yet</Empty>}
          {festivals.map(f => (
            <React.Fragment key={f.id}>
            <Row>
              <span style={{ flex: 1, fontSize: 11 }}>{f.name}</span>
              {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" aria-label={`Open the ${f.name} submission page`} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 24, minHeight: 24, color: 'var(--fg-dim)' }}><ExternalLink size={12} aria-hidden /></a>}
              {f.deadline && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{new Date(f.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
              {(() => { const n = festivalDeadline(f); return n && <span data-testid="festival-deadline" style={{ fontFamily: 'var(--mono)', fontSize: 11, color: n.tone === 'late' ? 'var(--danger)' : n.tone === 'soon' ? 'var(--warn)' : 'var(--fg-dim)' }}>{n.text}</span>; })()}
              {f.fee !== undefined && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{f.fee === 0 ? 'free' : `$${f.fee}`}</span>}
              <SteppedDisc compact label={`${f.name} submission status`} value={f.status} disabled={!isOwner} accent={FESTIVAL_STATUS_COLOR[f.status]}
                options={FESTIVAL_STATUSES.map((st) => ({ value: st, label: st }))}
                onChange={(st) => setFestivalStatus(f.id, st)} />
              {isOwner && <DelBtn onClick={() => delFestival(f.id)} />}
            </Row>
            {(isOwner || f.notes) && (isOwner
              ? <input key={f.notes ?? ''} aria-label={`Notes on ${f.name}`} placeholder="Note" defaultValue={f.notes ?? ''} maxLength={500}
                  onBlur={e => { const v = e.target.value.trim(); if (v !== (f.notes ?? '')) saveFestivals(festivals.map(x => x.id === f.id ? { ...x, notes: v || undefined } : x)); }}
                  style={{ width: '100%', background: 'transparent', border: 0, color: 'var(--fg-muted)', fontSize: 11 }} />
              : <p style={{ margin: 0, fontSize: 11, color: 'var(--fg-muted)' }}>{f.notes}</p>)}
            </React.Fragment>
          ))}
          {isOwner && feeLineStale && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
              <span style={{ flex: 1 }}>Fees: ${fees.toPay.toLocaleString()} still to pay, ${fees.paid.toLocaleString()} sent{feeLine ? ` · budget line says $${Number(feeLine.amount).toLocaleString()}` : ''}</span>
              <Button type="button" onClick={() => void pushFees()} variant="ghost" size="sm">{feeLine ? 'Update budget line' : 'Add to budget'}</Button>
            </div>
          )}
          {isOwner && <AddForm placeholder="Festival name" placeholders={['', '', 'Fee', 'Submission link']} fields={['text', 'date', 'number', 'text']} dateLabels={['Deadline']} onSubmit={(v) => v[0] && addFestival(v[0], v[1], v[2], v[3] ?? '')} accent={accent} rawAccent={rawAccent} />}
        </Panel>

        {isOwner && DEAL_KINDS.map(kind => (
          <DealPanel key={kind} kind={kind} list={dealList(settings, kind)} accent={accent} rawAccent={rawAccent}
            onChange={(next) => saveSettings({ ...settings, deals: { ...settings.deals, [kind]: next } })}
            onRemove={(d) => removeDeal(kind, d)} />
        ))}

        {isOwner && <Panel title="Settings" accent={accent}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', marginBottom: 4 }}>Default script format</div>
          <select
            value={settings.defaultScriptFormat || ''}
            onChange={e => setDefaultFormat(e.target.value as ScriptFormat | '')}
            aria-label="Default script format"
            style={{ width: '100%', background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '6px 8px', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, marginBottom: 12 }}
          >
            <option value="">Use the format’s default</option>
            {SCRIPT_FORMATS.map(f => <option key={f} value={f}>{SCRIPT_FORMAT_LABELS[f]}</option>)}
          </select>

          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', margin: '10px 0 6px' }}>Phases for this project</div>
          {PHASES.map(ph => (
            <Row key={ph.id}>
              <input
                aria-label={`Name for ${ph.label}`}
                defaultValue={stages.phase_labels[ph.id]?.label ?? ''}
                placeholder={ph.label}
                maxLength={30}
                onBlur={e => { if ((e.target.value.trim()) !== (stages.phase_labels[ph.id]?.label ?? '')) void saveStages(setLabel(stages, ph.id, e.target.value)); }}
                style={{ flex: 1, minWidth: 0, background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '3px 6px', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11 }}
              />
              {SKIPPABLE.includes(ph.id) && (
                <>
                  <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Skip</span>
                  <DiscSwitch on={stages.skip_phases.includes(ph.id)} onChange={() => void saveStages(setSkipped(stages, ph.id, !stages.skip_phases.includes(ph.id)))} label={`skip ${ph.label}`} accent={accent} />
                </>
              )}
            </Row>
          ))}
          <PackPicker projectId={projectId} packs={settings.packs ?? []} onChange={(next) => void savePacks(next)} accent={accent} />
          <PathPicker projectId={projectId} path={toProjectPath(settings.path)} onChange={(next) => void savePath(next)} accent={accent} />
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', margin: '10px 0 6px' }}>Ecosystem modules</div>
          {([
            ['scriptos', 'ScriptOS'], ['studio', 'Studio'], ['lounge', 'Lounge'],
            ['portfolio', 'Portfolio'], ['distribution', 'Distribution'],
          ] as [keyof ProjectSettings['modules'], string][]).map(([key, label]) => (
            <Row key={key}>
              <span style={{ flex: 1, fontSize: 11 }}>{label}</span>
              <DiscSwitch on={settings.modules[key]} onChange={() => toggleModule(key)} label={`toggle ${label}`} accent={accent} />
            </Row>
          ))}
        </Panel>}
      </div>
    </div>
  );
}

/**
 * The budget panel's permission gate. The budget is held by the roles that run the money: seeing it
 * and changing it are separate (the database decides). Three honest states: the read failed (say so,
 * offer a retry — never dress a network failure up as a refusal), the role lacks budget.read (the
 * NeedsCapability explanation; the owner previewing as that role is not offered "Ask the owner"), or
 * the person can see it (the way in).
 */
function BudgetGate({ projectId, isOwner, budgetCount, onRetry }: { projectId: string; isOwner: boolean; budgetCount: number; onRetry: () => void }) {
  const caps = useMyCapabilities(projectId);
  if (caps.error) {
    return (
      <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', margin: 0, lineHeight: 1.6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span>Couldn’t check who can see the budget just now.</span>
        <Button type="button" onClick={onRetry} variant="ghost" size="sm">Retry</Button>
      </p>
    );
  }
  if (!caps.loading && !caps.can('budget.read')) {
    return <NeedsCapability projectId={projectId} capability="budget.read" lead="The budget is held by the people who run the money." canAsk={!isOwner} />;
  }
  return (
    <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', margin: 0, lineHeight: 1.6 }}>
      {budgetCount === 0 ? 'No budget lines yet. ' : `${budgetCount} budget line${budgetCount === 1 ? '' : 's'}. `}
      The budget lives in Studio › Money: lines, spend, vendors and what is left.
      {' '}<Link href="/studio?tab=production&view=money" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: 'var(--fg)', textDecoration: 'underline' }}>Open the budget</Link>
    </p>
  );
}

function Panel({ title, accent, headerRight, children }: { title: string; accent: string; headerRight?: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'var(--glass)', border: '1px solid var(--hairline)', borderRadius: 14, padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: accent }}>{title}</span>
        {headerRight && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: 'var(--fg)' }}>{headerRight}</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>{children}</div>
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{children}</div>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', padding: '2px 0' }}>{children}</div>;
}
function DelBtn({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label="Delete" style={{ background: 'none', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', fontSize: 13, lineHeight: 1, flexShrink: 0, minWidth: 24, minHeight: 24 }} onMouseEnter={e => (e.currentTarget.style.opacity = '1')} onMouseLeave={e => (e.currentTarget.style.opacity = '0.7')}>×</button>;
}

function AddForm({ placeholder, placeholders, second, fields, dateLabels, onSubmit, accent, rawAccent }: { placeholder: string; placeholders?: string[]; second?: string; fields: string[]; dateLabels?: string[]; onSubmit: (vals: string[]) => void; accent: string; rawAccent?: string | null }) {
  const tintBase = rawAccent || 'var(--accent)';
  const [vals, setVals] = useState<string[]>(fields.map(() => ''));
  const set = (i: number, v: string) => setVals(p => p.map((x, idx) => idx === i ? v : x));
  const submit = () => { onSubmit(vals); setVals(fields.map(() => '')); };
  const inputStyle: React.CSSProperties = { flex: 1, minWidth: 0, background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '6px 8px', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, outline: 'none' };
  const dateLabelStyle: React.CSSProperties = { display: 'block', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 3 };
  // A date input never shows its placeholder, so a date field squeezed onto the text field's row was
  // an unlabelled blank box — and the fixed-width dates crushed the text field beside them ("Milest…").
  // Now the text field gets a row of its own and each date gets a row with a real, visible label.
  const dateLabelFor = (i: number) => (i === 1 ? (second || dateLabels?.[0] || '') : (dateLabels?.[1] || dateLabels?.[0] || ''));
  const hasDates = fields.some(f => f === 'date');
  const addButton = <button onClick={submit} aria-label="add" style={{ flexShrink: 0, background: tint(tintBase, 10), border: `1px solid ${tint(tintBase, 25)}`, color: accent, borderRadius: 8, padding: '0 12px', cursor: 'pointer', fontSize: 14, lineHeight: 1 }}>+</button>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {fields.map((f, i) => f !== 'date' && (
          <input
            key={i}
            type={f === 'number' ? 'number' : 'text'}
            value={vals[i]}
            onChange={e => set(i, e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submit()}
            placeholder={i === 0 ? placeholder : (placeholders?.[i] ?? '')}
            aria-label={i === 0 ? undefined : (placeholders?.[i] || second || `${placeholder} (${f === 'number' ? 'number' : 'detail'})`)}
            style={{ ...inputStyle, flex: f === 'number' ? '0 0 90px' : 1 }}
          />
        ))}
        {!hasDates && addButton}
      </div>
      {hasDates && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
          {fields.map((f, i) => f === 'date' && (
            <label key={i} style={{ flex: 1, minWidth: 0 }}>
              <span style={dateLabelStyle}>{dateLabelFor(i)}</span>
              <input
                type="date"
                value={vals[i]}
                onChange={e => set(i, e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submit()}
                aria-label={dateLabelFor(i)}
                style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }}
              />
            </label>
          ))}
          {addButton}
        </div>
      )}
    </div>
  );
}

/** Add someone by username, with their craft on this project. */
function AddCrewForm({ accent, rawAccent, onAdd }: { accent: string; rawAccent?: string | null; onAdd: (username: string, craft: string | null) => Promise<void> }) {
  const tintBase = rawAccent || 'var(--accent)';
  const [username, setUsername] = useState('');
  const [craft, setCraft] = useState<string | null>(null);
  const submit = async () => {
    if (!username.trim()) return;
    await onAdd(username, craft);
    setUsername('');
    setCraft(null);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
      <label className="sr-only" htmlFor="add-crew-username">Username</label>
      <input id="add-crew-username" value={username} onChange={e => setUsername(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void submit(); }} placeholder="Username" style={{ ...MINI_INPUT, padding: '6px 8px', fontSize: 11 }} />
      <CraftPicker label="Their craft" value={craft} onChange={setCraft} placeholder="Their craft (optional)" noneLabel="No craft" />
      <button type="button" onClick={() => void submit()} disabled={!username.trim()} style={{ background: tint(tintBase, 10), border: `1px solid ${tint(tintBase, 25)}`, color: accent, borderRadius: 8, padding: '5px 10px', cursor: username.trim() ? 'pointer' : 'default', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>ADD TO CREW</button>
    </div>
  );
}


/** One of the owner's deal lists (financing, insurance, distribution): party, amount, date, status, with a watch line. */
function DealPanel({ kind, list, onChange, onRemove, accent, rawAccent }: { kind: DealKind; list: Deal[]; onChange: (next: Deal[]) => void; onRemove: (d: Deal) => void; accent: string; rawAccent?: string | null }) {
  const copy = DEAL_COPY[kind];
  const total = kind === 'financing' ? financingTotal(list) : null;
  const small: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' };
  return (
    <Panel title={copy.title} accent={accent} headerRight={total && total.secured > 0 ? `${total.secured.toLocaleString('en-US')} secured` : undefined}>
      {list.length === 0 && <Empty>{copy.empty}</Empty>}
      {list.map(d => {
        const watch = dealWatch(kind, d);
        const setDeliveries = (next: NonNullable<Deal['deliveries']>) => onChange(list.map(x => x.id === d.id ? { ...x, deliveries: next } : x));
        const schedule = kind === 'distribution' && d.status === 'signed';
        const sum = schedule ? deliverySummary(d.deliveries) : null;
        return (
          <React.Fragment key={d.id}>
          <Row>
            <span style={{ flex: 1, fontSize: 11 }}>{d.party}</span>
            {d.amount !== undefined && <span style={small}>{d.amount.toLocaleString('en-US')}</span>}
            {d.date && <span style={small}>{new Date(`${d.date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
            {watch && <span data-testid="deal-watch" style={{ ...small, color: watch.warn ? 'var(--warn)' : 'var(--fg-dim)' }}>{watch.text}</span>}
            <SteppedDisc compact label={`${d.party} status`} value={d.status}
              options={DEAL_STATUSES[kind].map((st) => ({ value: st, label: st }))}
              onChange={(st) => onChange(list.map(x => x.id === d.id ? { ...x, status: st } : x))} />
            <DelBtn onClick={() => onRemove(d)} />
          </Row>
          {schedule && (
            <div style={{ margin: '2px 0 8px 14px', paddingLeft: 10, borderLeft: '1px solid rgba(var(--ink-rgb), 0.08)' }} aria-label={`${d.party} delivery schedule`}>
              <div style={{ ...small, marginBottom: 4 }} data-testid="delivery-summary" role="status">Deliveries owed{sum ? <> · <span style={{ color: sum.warn ? 'var(--warn)' : 'var(--fg-dim)' }}>{sum.text}</span></> : ' · none listed yet'}</div>
              {(d.deliveries ?? []).map(x => (
                <Row key={x.id}>
                  <DiscSwitch compact hideState label={`${x.item} delivered`} on={x.done} onChange={next => setDeliveries((d.deliveries ?? []).map(y => y.id === x.id ? { ...y, done: next } : y))} />
                  <span style={{ flex: 1, fontSize: 11, textDecoration: x.done ? 'line-through' : undefined, color: x.done ? 'var(--fg-dim)' : undefined }}>{x.item}</span>
                  {x.due && <span style={small}>{new Date(`${x.due}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
                  <DelBtn onClick={() => setDeliveries((d.deliveries ?? []).filter(y => y.id !== x.id))} />
                </Row>
              ))}
              <AddForm placeholder="Master, subtitles, key art…" fields={['text', 'date']} dateLabels={['Due']}
                onSubmit={(v) => { if (v[0]?.trim()) setDeliveries([...(d.deliveries ?? []), { id: crypto.randomUUID(), item: v[0].trim(), done: false, ...(v[1] ? { due: v[1] } : {}) }]); }}
                accent={accent} rawAccent={rawAccent} />
            </div>
          )}
          </React.Fragment>
        );
      })}
      <AddForm placeholder={copy.example} fields={['text', 'date', 'number']} dateLabels={[copy.date]}
        onSubmit={(v) => {
          if (!v[0]?.trim()) return;
          const amount = Number(v[2]);
          onChange([...list, { id: crypto.randomUUID(), party: v[0].trim(), status: DEAL_STATUSES[kind][0], ...(v[1] ? { date: v[1] } : {}), ...(v[2] !== '' && Number.isFinite(amount) && amount >= 0 ? { amount } : {}) }]);
        }}
        accent={accent} rawAccent={rawAccent} />
    </Panel>
  );
}
