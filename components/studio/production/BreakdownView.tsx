'use client';

import React, { useEffect, useMemo, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import Link from 'next/link';
import { ArrowDown, ArrowUp, DollarSign, PenLine, Plus, Printer, Settings2, Tags, Trash2 } from 'lucide-react';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';
import { ElementCard, STATUS_LABEL, money } from '@/components/breakdown/ElementCard';
import { catStyle } from '@/components/breakdown/CategoryChips';
import { LOCATION_STATUS, studio, useExpenses, useProjectLocations, useShootDays, useTimesheets, type BudgetItem } from '@/lib/studio';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useProjectProgress } from '@/lib/hooks/useProjectProgress';
import { breakdownFocus, type FocusAction } from '@/lib/studio/breakdown-focus';
import { BreakdownFocus } from './BreakdownFocus';
import { labourByDay, moneySummary, money as formatMoney } from '@/lib/studio/money';
import { breakdown, BUDGET_PREFIX, costByCategory, costByScene, costOfScenes, useBreakdown, useBreakdownMemory, ELEMENT_STATUSES, type BreakdownCategory, type BreakdownElement, type BreakdownState, type ElementStatus, type ProjectSuggestion } from '@/lib/breakdown';
import { useProject } from '@/lib/os';
import { announceProgressChange } from '@/lib/supabase/progress';
import { eighthsOf } from '@/lib/studio/shoot-days';
import { pages, stripKind, STRIP_LABEL } from '@/lib/studio/stripboard';
import type { SceneRow } from '@/lib/studio';
import { useStudio } from '../StudioContext';
import { ErrorBar, Modal, cx } from '../ui';
import { breakdownDoc } from '@/lib/studio/breakdown-print';
import { printDocument } from '@/lib/print/print';
import { PrintButton } from '@/components/ui/PrintButton';
import { assertReportRead, elementReportDoc, locationReportDoc } from '@/lib/studio/breakdown-reports';
import s from '../studio.module.css';
import v from './breakdownView.module.css';


/**
 * The production's breakdown: every element by category (with its cost and
 * who's on it) or scene by scene as breakdown sheets. Tagging happens in the
 * script; this is where the team sources, prices and prints it, and where
 * the categories and their unit costs are set.
 */
import { BriefHints } from '@/components/brief/BriefHints';

/**
 * From your script (D-1): the elements the script's action names, computed
 * over the whole project by lib/breakdown/disperse and offered here, ranked
 * — certainty first, then coverage. Nothing is written until someone accepts:
 * accepting tags the element in every scene that named it, through the same
 * tag path a hand tag takes; dismissing files the name away for this project.
 */
function ScriptSuggestions({ projectId, bd, scenes, sceneLines, castOf, doubtful }: {
  projectId: string;
  bd: BreakdownState;
  scenes: Array<{ id: string; ordinal: number | null }>;
  sceneLines: Map<string, Array<{ type: string; text: string }>>;
  castOf: (scene: { id: string }) => string[];
  doubtful: Set<number>;
}) {
  const { toast } = useToast();
  const memory = useBreakdownMemory(projectId);
  const [busy, setBusy] = useState<string | null>(null);
  // The dispersal engine loads on demand: the suggester's weight stays
  // out of the Studio page's first-load graph (the page sits at its
  // bundle cap), and the offers simply appear when the module lands.
  const [loaded, setLoaded] = useState<ProjectSuggestion[]>([]);
  const suggestions = bd.status === 'ready' ? loaded : [];
  useEffect(() => {
    if (bd.status !== 'ready') return;
    let alive = true;
    const dispersalScenes = scenes.map((row) => {
      const lines = sceneLines.get(row.id) ?? [];
      return {
        id: row.id,
        actionText: lines.filter((l) => l.type === 'action').map((l) => l.text).join('\n'),
        characters: castOf(row),
        confidence: row.ordinal != null && doubtful.has(row.ordinal) ? 40 : undefined,
      };
    });
    import('@/lib/breakdown/disperse')
      .then((m) => {
        if (!alive) return;
        setLoaded(m.suggestForProject({
          scenes: dispersalScenes,
          elements: bd.elements.rows,
          categories: bd.categories.rows,
          tags: bd.tags.rows,
          dismissed: bd.dismissed,
          memory,
        }));
      })
      .catch(() => { if (alive) setLoaded([]); });
    return () => { alive = false; };
  }, [bd.status, bd.elements.rows, bd.categories.rows, bd.tags.rows, bd.dismissed, scenes, sceneLines, castOf, doubtful, memory]);

  if (!suggestions.length) return null;
  const shown = suggestions.slice(0, 10);
  const sure = suggestions.filter((x) => x.reason !== 'detected');
  const categoryLabel = (id: string) => bd.categoryById.get(id)?.label ?? '';

  const accept = async (one: ProjectSuggestion) => {
    setBusy(one.name);
    try {
      for (const sceneId of one.sceneIds) await breakdown.tag(sceneId, one.name, one.categoryId);
      toast(`${one.name} tagged in ${one.sceneIds.length} ${one.sceneIds.length === 1 ? 'scene' : 'scenes'}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not tag that', 'error');
    } finally { setBusy(null); }
  };
  const acceptSure = async () => {
    setBusy('*');
    try {
      for (const one of sure) {
        for (const sceneId of one.sceneIds) await breakdown.tag(sceneId, one.name, one.categoryId);
      }
      toast(`${sure.length} sure ones tagged from the script`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not tag those', 'error');
    } finally { setBusy(null); }
  };
  const dismiss = async (one: ProjectSuggestion) => {
    try { await breakdown.dismiss(projectId, one.name); } catch (e) { toast(e instanceof Error ? e.message : 'Could not dismiss that', 'error'); }
  };

  return (
    <section aria-label="From your script" style={{ marginBottom: 16, border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 14, padding: '12px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h3 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: 0 }}>From your script</h3>
        <span className={s.hint}>{suggestions.length} {suggestions.length === 1 ? 'element' : 'elements'} the script names, untagged</span>
        <span className={v.spacer} />
        {sure.length > 1 && (
          <button type="button" className={cx(s.btn, s.small)} disabled={busy != null} onClick={() => void acceptSure()}>
            {busy === '*' ? 'Tagging…' : `Accept the sure ones (${sure.length})`}
          </button>
        )}
      </div>
      <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 6 }}>
        {shown.map((one) => (
          <li key={one.name} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600 }}>{one.name}</span>
            <span className={s.hint}>{categoryLabel(one.categoryId)}</span>
            <span className={s.hint}>{one.sceneIds.length} {one.sceneIds.length === 1 ? 'scene' : 'scenes'}{one.reason === 'detected' ? ' · new in the script' : ''}</span>
            <span className={v.spacer} />
            <button type="button" className={cx(s.btn, s.small)} disabled={busy != null} onClick={() => void accept(one)}>
              {busy === one.name ? 'Tagging…' : 'Tag it'}
            </button>
            <button type="button" className={cx(s.btn, s.small)} disabled={busy != null} onClick={() => void dismiss(one)}>Dismiss</button>
          </li>
        ))}
      </ul>
      {suggestions.length > shown.length && <p className={s.hint} style={{ margin: '8px 0 0' }}>…and {suggestions.length - shown.length} more, as these are settled.</p>}
    </section>
  );
}

export function BreakdownView({ crew, onNavigate }: { crew: Array<{ user_id: string; username: string }>; onNavigate?: (view: string) => void }) {
  const { project, scenes, scriptId, isOwner, castOf: castOfScene, doubtfulSceneOrdinals, sceneLines } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  const bd = useBreakdown(project.id);
  const [mode, setMode] = useState<'category' | 'scene' | 'day'>('category');
  const [status, setStatus] = useState<ElementStatus | 'all'>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [pushNonce, setPushNonce] = useState(0);

  const categories = bd.categories.rows;
  const elements = bd.elements.rows;
  const costs = useMemo(() => costByCategory(categories, elements), [categories, elements]);
  const total = costs.reduce((n, c) => n + c.amount, 0);
  const unpriced = costs.reduce((n, c) => n + c.unpriced, 0);
  const ready = elements.filter((e) => e.status === 'ready').length;

  // Readiness leads the tab: the project's phase and milestones, this breakdown's own numbers, and the budget for those who may read it.
  const { signals, progress } = useProjectProgress(project.id);
  const caps = useMyCapabilities(project.id);
  const seesBudget = caps.can('budget.read');
  const expenses = useExpenses(project.id);
  // Null until read: an unread budget is not an empty one, and the tab says nothing about money until it knows.
  const [budgetRead, setBudgetRead] = useState<{ projectId: string; lines: BudgetItem[] | null } | null>(null);
  const [budgetAttempt, setBudgetAttempt] = useState(0);
  useEffect(() => {
    if (!seesBudget) return;
    let live = true;
    studio.listBudgetLines(project.id)
      .then((lines) => { if (live) setBudgetRead({ projectId: project.id, lines }); })
      .catch(() => { if (live) setBudgetRead({ projectId: project.id, lines: null }); });
    return () => { live = false; };
  }, [project.id, seesBudget, pushNonce, budgetAttempt]);
  const budgetNow = seesBudget && budgetRead?.projectId === project.id ? budgetRead : null;
  const budgetLines = budgetNow?.lines ?? null;

  // Labour logged on each dated shoot day (what the person can see: the owner and the money tool's readers see everyone's hours).
  const shootDays = useShootDays(project.id);
  const places = useProjectLocations(project.id);
  const timesheets = useTimesheets(project.id);
  const labour = useMemo(() => {
    const dated = new Map<number, string>();
    for (const d of shootDays.rows) if (d.shoot_date) dated.set(d.day_number, d.shoot_date);
    return labourByDay(timesheets.rows, dated);
  }, [shootDays.rows, timesheets.rows]);
  const sceneCost = useMemo(() => costByScene(scenes.rows.map((sc) => sc.id), bd.tags.rows, elements, categories), [scenes.rows, bd.tags.rows, elements, categories]);
  // The days as the schedule has them (a scene with no shoot day is on day 1, as everywhere else in the Studio).
  const dayCost = useMemo(() => {
    const days = new Map<number, string[]>();
    for (const sc of scenes.rows) days.set(sc.shoot_day ?? 1, [...(days.get(sc.shoot_day ?? 1) ?? []), sc.id]);
    const order = Array.from(days.keys()).sort((x, y) => x - y);
    const cost = costOfScenes(order.map((d) => [String(d), days.get(d)!] as const), bd.tags.rows, elements, categories);
    return order.map((d) => ({ day: d, sceneIds: days.get(d)!, line: cost.get(String(d))! }));
  }, [scenes.rows, bd.tags.rows, elements, categories]);

  const focus = useMemo(() => {
    const taggedScenes = new Set(bd.tags.rows.map((t) => t.scene_id));
    const money = budgetLines ? moneySummary(budgetLines, expenses.rows, timesheets.rows) : null;
    const fromBreakdown = (budgetLines ?? []).filter((l) => l.category.startsWith(BUDGET_PREFIX)).reduce((n, l) => n + Number(l.amount), 0);
    return breakdownFocus({
      signals, progress, scriptId,
      scenes: scenes.rows.length,
      scenesTagged: scenes.rows.filter((sc) => taggedScenes.has(sc.id)).length,
      elements: {
        total: elements.length,
        needed: elements.filter((e) => e.status === 'needed').length,
        sourcing: elements.filter((e) => e.status === 'sourcing').length,
        ready,
        unpriced,
      },
      budget: budgetLines && money ? { lines: budgetLines.length, planned: money.totals.planned, actual: money.totals.committed + money.totals.paid, estimate: total, fromBreakdown } : null,
    });
  }, [signals, progress, scriptId, scenes.rows, bd.tags.rows, elements, ready, unpriced, total, budgetLines, expenses.rows, timesheets.rows]);

  const sceneById = useMemo(() => new Map(scenes.rows.map((sc) => [sc.id, sc])), [scenes.rows]);
  const scenesOf = useMemo(() => {
    const m = new Map<string, SceneRow[]>();
    for (const t of bd.tags.rows) {
      const sc = sceneById.get(t.scene_id);
      if (sc) m.set(t.element_id, [...(m.get(t.element_id) ?? []), sc]);
    }
    m.forEach((list) => list.sort((a, b) => a.scene_number - b.scene_number));
    return m;
  }, [bd.tags.rows, sceneById]);

  const visible = (e: BreakdownElement) => (status === 'all' || e.status === status) && (!q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase()));
  const open = openId ? bd.elementById.get(openId) ?? null : null;

  const pushToBudget = async () => {
    setPushing(true);
    try {
      const r = await breakdown.syncBudget(project.id, costs.map((c) => ({ label: c.category.label, amount: c.amount })));
      await refreshProject(project.id);
      announceProgressChange(project.id);
      setPushNonce((n) => n + 1);
      const changed = r.added + r.updated + r.removed;
      const n = costs.filter((c) => c.amount > 0).length;
      const estimated = costs.reduce((x, c) => x + c.estimated, 0);
      const basis = estimated > 0 ? ` (${money(estimated)} of it from category unit costs, not element prices)` : '';
      toast(changed ? `Budget updated from the breakdown — ${money(total)}${basis} across ${n} categor${n === 1 ? 'y' : 'ies'}.` : 'The budget already matches the breakdown.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update the budget', 'error');
    } finally {
      setPushing(false);
    }
  };

  const onFocusAction = (a: FocusAction) => {
    if (a === 'push-budget') void pushToBudget();
    else if (a === 'categories') setEditing(true);
    else { setMode('category'); setQ(''); setStatus(elements.some((e) => e.status === 'needed') ? 'needed' : 'sourcing'); }
  };

  const printSheets = () => {
    const ordered = [...categories].sort((x, y) => x.position - y.position);
    const ok = printDocument(breakdownDoc({
      project: project.title,
      accent: project.accent_color, logo: project.logo_url,
      scenes: scenes.rows.map((sc) => {
        const ids = new Set(bd.tags.rows.filter((t) => t.scene_id === sc.id).map((t) => t.element_id));
        const boxes = ordered.map((c) => {
          const names = elements.filter((e) => ids.has(e.id) && e.category_id === c.id).map((e) => e.name);
          if (c.key === 'cast') names.unshift(...castOfScene(sc));
          return { label: c.label, names };
        }).filter((bx) => bx.names.length > 0);
        return { number: sc.scene_number, heading: sc.heading ?? sc.title ?? '', kind: STRIP_LABEL[stripKind(sc)], pages: pages(eighthsOf(sc.est_duration)), day: sc.shoot_day ?? 1, boxes };
      }),
      generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    }));
    if (!ok) toast('Could not open the print dialog.', 'error');
  };

  const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const reportHead = () => ({ project: project.title, accent: project.accent_color, logo: project.logo_url, generated: today() });

  // What is on screen: the status filter and the search narrow the element report too.
  const elementReport = () => {
    assertReportRead([['the breakdown', bd.status], ['the scenes', scenes.status]]);
    return elementReportDoc({
    ...reportHead(),
    showing: [status === 'all' ? '' : `${STATUS_LABEL[status]} only`, q.trim() ? `names with "${q.trim()}"` : ''].filter(Boolean).join(', ') || undefined,
    elements: [...categories].sort((x, y) => x.position - y.position).flatMap((c) => elements.filter((e) => e.category_id === c.id && visible(e)).map((e) => {
      const where = scenesOf.get(e.id) ?? [];
      return {
        category: c.label, name: e.name, status: STATUS_LABEL[e.status],
        scenes: where.map((x) => x.scene_number), days: where.map((x) => x.shoot_day ?? 1),
        cost: e.cost != null ? money(e.cost) : c.unit_cost ? `${money(c.unit_cost)} (category rate)` : '',
      };
    })),
    });
  };

  const locationReport = () => {
    // Without the records the report would show places as having no address.
    assertReportRead([['the scenes', scenes.status], ['the locations’ records', places.status]]);
    const nameOfId = new Map(places.rows.map((r) => [r.id, r.name]));
    return locationReportDoc({
      ...reportHead(),
      records: places.rows.map((r) => ({ name: r.name, address: r.address, status: LOCATION_STATUS.find((x) => x.id === r.status)?.label })),
      scenes: scenes.rows.map((sc) => ({
        number: sc.scene_number, heading: sc.heading ?? sc.title ?? '', place: (sc.location_id ? nameOfId.get(sc.location_id) : undefined) ?? sc.location ?? '',
        kind: STRIP_LABEL[stripKind(sc)], eighths: eighthsOf(sc.est_duration), day: sc.shoot_day ?? 1, cast: castOfScene(sc),
      })),
    });
  };

  // The group-by tabs stand on their own const: with nothing tagged yet they are also shown over the empty
  // state, because the By scene sheets (and their doubtful-read notes) must stay reachable before anything
  // is tagged — a doubtful scene is exactly the one whose tags may all be missing.
  const groupTabs = (
    <div className={s.chips} role="tablist" aria-label="Group by">
      <button type="button" role="tab" aria-selected={mode === 'category'} className={cx(s.chip, mode === 'category' && s.chipOn)} onClick={() => setMode('category')}>By category</button>
      <button type="button" role="tab" aria-selected={mode === 'scene'} className={cx(s.chip, mode === 'scene' && s.chipOn)} onClick={() => setMode('scene')}>By scene</button>
      <button type="button" role="tab" aria-selected={mode === 'day'} className={cx(s.chip, mode === 'day' && s.chipOn)} onClick={() => setMode('day')}>Cost by day</button>
    </div>
  );

  if (bd.status === 'loading' && !categories.length) {
    return <div className="skeleton" style={{ height: 240, borderRadius: 14 }} role="status" aria-busy="true" aria-label="Loading the breakdown" />;
  }

  return (
    <div>
      <BreakdownFocus focus={focus} projectId={project.id} onAction={onFocusAction} readinessHref="/studio?tab=production&view=readiness" />
      {budgetNow && !budgetNow.lines && <ErrorBar message="Could not read the budget, so nothing is said about it here." onRetry={() => setBudgetAttempt((n) => n + 1)} />}
      <div className={v.top}>
        <div className={v.totals}>
          <div className={v.total}><div className={v.totalValue}>{elements.length}</div><div className={v.totalLabel}>Elements</div></div>
          <div className={v.total}><div className={v.totalValue}>{elements.length ? Math.round((ready / elements.length) * 100) : 0}%</div><div className={v.totalLabel}>Ready</div></div>
          <div className={v.total}><div className={v.totalValue}>{money(total)}</div><div className={v.totalLabel}>Est. cost</div></div>
          {unpriced > 0 && <div className={v.total}><div className={v.totalValue}>{unpriced}</div><div className={v.totalLabel}>Unpriced</div></div>}
        </div>
        <span className={v.spacer} />
        <button type="button" className={cx(s.btn, s.small)} onClick={() => setEditing(true)}><Settings2 size={11} aria-hidden /> Categories & rates</button>
        <button type="button" className={cx(s.btn, s.small)} onClick={pushToBudget} disabled={pushing || !elements.length} title="Write the breakdown’s cost per category into the project budget"><DollarSign size={11} aria-hidden /> {pushing ? 'Updating…' : 'Push to budget'}</button>
        <button type="button" className={cx(s.btn, s.small)} onClick={printSheets} disabled={!scenes.rows.length}><Printer size={11} aria-hidden /> Breakdown sheets</button>
      </div>
      <div className={v.top} role="group" aria-label="Reports">
        <span className={s.hint}>Element report</span>
        <PrintButton label="the element report" build={elementReport} />
        <span className={s.hint}>Location report</span>
        <PrintButton label="the location report" build={locationReport} />
      </div>

      <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={['breakdown']} style={{ marginBottom: 16 }} />

      <ScriptSuggestions projectId={project.id} bd={bd} scenes={scenes.rows} sceneLines={sceneLines} castOf={castOfScene} doubtful={doubtfulSceneOrdinals} />

      {elements.length === 0 && mode === 'category' ? (
        <>
          <div className={v.filters}>{groupTabs}</div>
          <EmptyState
            icon={<Tags size={26} />}
            title="Nothing broken down yet"
            subtitle="Tag what each scene needs in the script (Ctrl+Shift+B)."
            action={scriptId ? <Link href={`/editor?script=${scriptId}`} className={s.btnPrimary}><PenLine size={12} /> Break down the script</Link> : undefined}
          />
        </>
      ) : (
        <>
          <div className={v.filters}>
            {groupTabs}
            <div className={s.chips} role="group" aria-label="Status">
              {(['all', ...ELEMENT_STATUSES] as const).map((st) => (
                <button key={st} type="button" aria-pressed={status === st} className={cx(s.chip, status === st && s.chipOn)} onClick={() => setStatus(st)}>
                  {st !== 'all' && <span className={cx(v.status, v[`status_${st}`])} aria-hidden />}
                  {st === 'all' ? 'All' : STATUS_LABEL[st]}
                  <span className={s.count}>{st === 'all' ? elements.length : elements.filter((e) => e.status === st).length}</span>
                </button>
              ))}
            </div>
            <label className="sr-only" htmlFor="bd-search">Find an element</label>
            <input id="bd-search" className={cx(s.input, v.search)} placeholder="Find an element…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>

          <div className={cx(v.layout, open && v.layoutOpen)}>
            {mode === 'category' ? (
              <div className={v.cats}>
                {[...categories].sort((a, b) => a.position - b.position).map((c) => {
                  const mine = elements.filter((e) => e.category_id === c.id);
                  const shown = mine.filter(visible);
                  if (!mine.length || !shown.length) return null;
                  const cost = costs.find((x) => x.category.id === c.id);
                  return (
                    <section key={c.id} className={v.cat} style={catStyle(c.color)} aria-labelledby={`cat-${c.id}`}>
                      <div className={v.catHead}>
                        <span className={v.dot} aria-hidden />
                        <h3 id={`cat-${c.id}`} className={v.catName}>{c.label}</h3>
                        <span className={v.catMeta}>{mine.length} · {money(cost?.amount ?? 0)}</span>
                      </div>
                      <ul className={v.rows}>
                        {shown.map((e) => {
                          const where = scenesOf.get(e.id) ?? [];
                          const owner = crew.find((m) => m.user_id === e.assigned_to)?.username;
                          return (
                            <li key={e.id}>
                              <button type="button" className={cx(v.row, openId === e.id && v.rowOn)} aria-expanded={openId === e.id} onClick={() => setOpenId(openId === e.id ? null : e.id)}>
                                <span className={cx(v.status, v[`status_${e.status}`])} aria-hidden />
                                <span style={{ minWidth: 0 }}>
                                  <span className={v.rowName} style={{ display: 'block' }}>{e.name}<span className="sr-only">, {STATUS_LABEL[e.status]}</span></span>
                                  <span className={v.rowSub} style={{ display: 'block' }}>
                                    {where.length ? `Sc ${where.map((x) => x.scene_number).join(' · ')}` : 'Not in this script'}{owner ? ` · ${owner}` : ''}
                                  </span>
                                </span>
                                <span className={v.rowCost}>{e.cost != null ? money(e.cost) : c.unit_cost ? `${money(c.unit_cost)}*` : '—'}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ) : mode === 'day' ? (
              <div className={v.sheets}>
                <p className={s.hint} style={{ marginTop: 0 }}>What each shoot day needs, at each element’s price or its category’s unit cost. An element used by two scenes on one day counts once; day costs can add up to more than the total when an element is needed on several days.</p>
                {dayCost.map(({ day, sceneIds, line }) => (
                  <section key={day} className={v.sheet} aria-label={`Day ${day} cost`}>
                    <div className={v.sheetHead}>
                      <span className={v.sheetNum}>{day}</span>
                      <span className={v.sheetHeading}>Day {day} · {sceneIds.length} {sceneIds.length === 1 ? 'scene' : 'scenes'}</span>
                      <span className={v.sheetMeta}>{money(line.amount)}{line.unpriced > 0 ? ` · ${line.unpriced} unpriced` : ''}</span>
                    </div>
                    {labour.get(day) && (
                      <p className={s.hint} style={{ margin: '6px 0 0' }}>
                        Labour logged: {formatMoney(labour.get(day)!.paid)} approved ({labour.get(day)!.hours} h)
                        {labour.get(day)!.pendingHours > 0 ? ` · ${labour.get(day)!.pendingHours} h waiting for approval` : ''}
                        {labour.get(day)!.unratedHours > 0 ? ` · ${labour.get(day)!.unratedHours} h with no rate` : ''}
                      </p>
                    )}
                    <ul className={v.rows}>
                      {sceneIds.map((id) => {
                        const sc = sceneById.get(id)!;
                        const c = sceneCost.get(id);
                        return <li key={id} className={v.rowSub} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>{sc.scene_number}. {sc.heading ?? sc.title}</span><span>{money(c?.amount ?? 0)}</span></li>;
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <div className={v.sheets}>
                {scenes.rows.map((sc) => {
                  const ids = new Set(bd.tags.rows.filter((t) => t.scene_id === sc.id).map((t) => t.element_id));
                  const cast = castOfScene(sc);
                  const castCat = categories.find((c) => c.key === 'cast');
                  const boxes = [...categories].sort((a, b) => a.position - b.position)
                    .map((c) => ({ c, items: elements.filter((e) => ids.has(e.id) && e.category_id === c.id && visible(e)) }))
                    .filter((x) => x.items.length || (x.c.id === castCat?.id && cast.length));
                  return (
                    <section key={sc.id} className={v.sheet} aria-label={`Scene ${sc.scene_number}`}>
                      <div className={v.sheetHead}>
                        <span className={v.sheetNum}>{sc.scene_number}</span>
                        <span className={v.sheetHeading}>{sc.heading ?? sc.title}</span>
                        <span className={v.sheetMeta}>{STRIP_LABEL[stripKind(sc)]} · {pages(eighthsOf(sc.est_duration))} pp · Day {sc.shoot_day ?? 1} · {money(sceneCost.get(sc.id)?.amount ?? 0)}</span>
                      </div>
                      {sc.ordinal != null && doubtfulSceneOrdinals.has(sc.ordinal) && (
                        <p className={v.empty} role="note">The script read for this scene is doubtful, so what is tagged here may be off. Review it in the editor (Doubtful reads).</p>
                      )}
                      {boxes.length === 0 ? <p className={v.empty}>Nothing tagged in this scene.</p> : (
                        <div className={v.boxes}>
                          {boxes.map(({ c, items }) => (
                            <div key={c.id} className={v.box} style={catStyle(c.color)}>
                              <div className={v.boxLabel}>{c.label}</div>
                              <div className={v.boxItems}>
                                {c.id === castCat?.id && cast.map((name) => <span key={name} className={v.boxItem} style={{ cursor: 'default' }}>{name}</span>)}
                                {items.map((e) => <button key={e.id} type="button" className={v.boxItem} onClick={() => setOpenId(e.id)}>{e.name}</button>)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            {open && (
              <div className={v.drawer}>
                <ElementCard
                  key={open.id}
                  element={open}
                  state={bd}
                  crew={crew}
                  scenes={(scenesOf.get(open.id) ?? []).map((sc) => ({ key: sc.id, label: String(sc.scene_number) }))}
                  scenesLabel={`In ${(scenesOf.get(open.id) ?? []).length} scene${(scenesOf.get(open.id) ?? []).length === 1 ? '' : 's'}`}
                  onClose={() => setOpenId(null)}
                  onNavigate={onNavigate}
                />
              </div>
            )}
          </div>
        </>
      )}

      {editing && <CategoryEditor bd={bd} projectId={project.id} isOwner={isOwner} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** The project's categories: names, colours, unit costs and order — data, not code. */
function CategoryEditor({ bd, projectId, isOwner, onClose }: { bd: BreakdownState; projectId: string; isOwner: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [label, setLabel] = useState('');
  const [color, setColor] = useState('#7c8dff');
  const cats = [...bd.categories.rows].sort((a, b) => a.position - b.position);
  const countOf = (id: string) => bd.elements.rows.filter((e) => e.category_id === id).length;

  const save = async (c: BreakdownCategory, patch: Partial<Pick<BreakdownCategory, 'label' | 'color' | 'position' | 'unit_cost'>>) => {
    bd.categories.upsertLocal({ ...c, ...patch });
    try {
      bd.categories.upsertLocal(await breakdown.updateCategory(c.id, patch));
    } catch (e) {
      bd.categories.upsertLocal(c);
      toast(e instanceof Error ? e.message : 'Could not save the category', 'error');
    }
  };

  const move = async (i: number, dir: -1 | 1) => {
    const a = cats[i];
    const b = cats[i + dir];
    if (!a || !b) return;
    await Promise.all([save(a, { position: b.position }), save(b, { position: a.position })]);
  };

  const add = async () => {
    const name = label.trim();
    if (!name) return;
    try {
      const row = await breakdown.addCategory(projectId, name, color, new Set(cats.map((c) => c.key)), (cats[cats.length - 1]?.position ?? -1) + 1);
      bd.categories.upsertLocal(row);
      setLabel('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add the category', 'error');
    }
  };

  const remove = async (c: BreakdownCategory) => {
    const n = countOf(c.id);
    if (!await confirm({ title: `Delete “${c.label}”?`, message: n ? `Its ${n} element${n === 1 ? '' : 's'} come out of the breakdown too, off every scene. The script text is not changed.` : 'It has no elements.', confirmLabel: 'Delete category' })) return;
    try {
      await breakdown.deleteCategory(c.id);
      bd.categories.removeLocal(c.id);
      await bd.elements.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete the category', 'error');
    }
  };

  return (
    <Modal title="Categories & rates" compact onClose={onClose} actions={<button type="button" className={cx(s.btnPrimary, s.small)} onClick={onClose}>Done</button>}>
      <p className={s.hint} style={{ marginTop: 0 }}>A unit cost prices any element in the category that has none of its own.</p>
      <div className={v.edRows}>
        {cats.map((c, i) => (
          <div key={c.id} className={v.edRow} data-testid="cat-row">
            <label className="sr-only" htmlFor={`cc-${c.id}`}>{c.label} colour</label>
            <input id={`cc-${c.id}`} type="color" className={cx(v.colorInput, v.edSw)} defaultValue={c.color} onBlur={(e) => { if (e.target.value !== c.color) void save(c, { color: e.target.value }); }} />
            <div className={v.edName}>
              <label className="sr-only" htmlFor={`cl-${c.id}`}>{c.label} name</label>
              <input id={`cl-${c.id}`} className={s.input} defaultValue={c.label} maxLength={60}
                onBlur={(e) => { const x = e.target.value.trim(); if (x && x !== c.label) void save(c, { label: x }); else e.target.value = c.label; }} />
            </div>
            <div className={v.edRate}>
              <label className="sr-only" htmlFor={`cu-${c.id}`}>{c.label} unit cost</label>
              <input id={`cu-${c.id}`} className={s.input} inputMode="decimal" defaultValue={c.unit_cost ? String(c.unit_cost) : ''} placeholder="$ each"
                onBlur={(e) => { const n = e.target.value.trim() === '' ? 0 : Number(e.target.value.replace(/[^0-9.]/g, '')); if (Number.isFinite(n) && n !== c.unit_cost) void save(c, { unit_cost: n }); }} />
            </div>
            <div className={v.edCount} data-testid="cat-count">{countOf(c.id)} element{countOf(c.id) === 1 ? '' : 's'}</div>
            <div className={v.edActions}>
              <button type="button" className={s.iconBtn} aria-label={`Move ${c.label} up`} disabled={i === 0} onClick={() => void move(i, -1)}><ArrowUp size={14} /></button>
              <button type="button" className={s.iconBtn} aria-label={`Move ${c.label} down`} disabled={i === cats.length - 1} onClick={() => void move(i, 1)}><ArrowDown size={14} /></button>
              {isOwner && <button type="button" className={s.iconBtn} aria-label={`Delete ${c.label}`} onClick={() => void remove(c)}><Trash2 size={14} /></button>}
            </div>
          </div>
        ))}
        <div className={v.edAdd}>
          <label className="sr-only" htmlFor="cc-new">New category colour</label>
          <input id="cc-new" type="color" className={v.colorInput} value={color} onChange={(e) => setColor(e.target.value)} />
          <div>
            <label className="sr-only" htmlFor="cl-new">New category name</label>
            <input id="cl-new" className={s.input} value={label} maxLength={60} placeholder="New category, e.g. Weapons" onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} />
          </div>
          <button type="button" className={cx(s.btn, s.small)} onClick={() => void add()} disabled={!label.trim()}><Plus size={11} aria-hidden /> Add</button>
        </div>
      </div>
    </Modal>
  );
}
