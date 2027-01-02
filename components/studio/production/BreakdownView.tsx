'use client';

import { undoableDelete } from '@/lib/os/undo-rows';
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
import { useOwnsLead } from './ProductionLead';
import { labourByDay, moneySummary, money as formatMoney } from '@/lib/studio/money';
import { breakdown, BUDGET_PREFIX, costByCategory, costByScene, costOfScenes, useBreakdown, ELEMENT_STATUSES, type BreakdownCategory, type BreakdownElement, type BreakdownState, type ElementStatus } from '@/lib/breakdown';
import { useProject } from '@/lib/os';
import { announceProgressChange } from '@/lib/supabase/progress';
import { eighthsOf } from '@/lib/studio/shoot-days';
import { isUnsplitBoard, pages, stripKind, STRIP_LABEL } from '@/lib/studio/stripboard';
import type { SceneRow } from '@/lib/studio';
import { useStudio } from '../StudioContext';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { ErrorBar, cx } from '../ui';
import { Modal } from '@/components/ui/Modal';
// The print-sheet and report builders load on demand (see printSheets
// and the report factories below): they are click-time weight, and the
// Studio page sits at its bundle cap.
import { PrintButton } from '@/components/ui/PrintButton';
import { ToolHeader } from '../ToolHeader';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { FilterBar } from '@/components/ui/FilterBar';
import { LongListNav, longListKeyDown, useLongListChoice } from '@/components/ui/LongListNav';
import { findJumpTarget, groupLongList } from '@/lib/ui/long-list';
import { placeResolver } from '@/lib/film/places';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
type ReportsMod = typeof import('@/lib/studio/breakdown-reports');
import s from '../studio.module.css';
import v from './breakdownView.module.css';


/**
 * The production's breakdown: every element by category (with its cost and
 * who's on it) or scene by scene as breakdown sheets. Tagging happens in the
 * script; this is where the team sources, prices and prints it, and where
 * the categories and their unit costs are set.
 */
import { BriefHints } from '@/components/brief/BriefHints';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { sceneLabel } from '@/lib/studio/scene-label';
import { Skeleton } from '@/components/ui/Skeleton';
import { PillZone } from '@/components/island/PillZone';
import { ListRow, SideSheet, StatStrip } from '../blocks';

// The "From your script" offers load on demand: their engine and UI
// stay out of the Studio page's first-load graph (the page sits at its
// bundle cap), and the section simply appears when the chunk lands.
const ScriptSuggestions = lazyPanel(() => import('./ScriptSuggestions').then((m) => m.ScriptSuggestions));


export function BreakdownView({ crew, onNavigate }: { crew: Array<{ user_id: string; username: string }>; onNavigate?: (view: string) => void }) {
  const { project, scenes, scriptId, isOwner, castOf: castOfScene, doubtfulSceneOrdinals, sceneLines, followScene, attendScene } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  const bd = useBreakdown(project.id);
  const [mode, setMode] = useState<'category' | 'scene' | 'day'>(() => (followScene ? 'scene' : 'category'));
  // Linked split screen: the script's scene is a sheet, so following it
  // shows the sheets (the Readiness precedent: the followed scene opens).
  useOnChange(followScene, (f) => { if (f) setMode('scene'); });
  useEffect(() => {
    if (!followScene) return;
    const raf = requestAnimationFrame(() => {
      (document.getElementById(`bd-scene-${followScene.sceneId}`) ?? document.getElementById(`bd-day-scene-${followScene.sceneId}`))
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return () => cancelAnimationFrame(raf);
  }, [followScene]);
  const [status, setStatus] = useState<ElementStatus | 'all'>('all');
  // Long-list navigation for the scene sheets (Run C): grouping and density
  // are device-level choices; density is shared with Readiness.
  const [sheetGroup, setSheetGroup] = useLongListChoice<'order' | 'day' | 'location'>('mc_longlist_breakdown_group', ['order', 'day', 'location'], 'order');
  const [density, setDensity] = useLongListChoice('mc_longlist_density', ['comfortable', 'compact'], 'comfortable');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const toggleElement = (id: string) => setOpenId(openId === id ? null : id);
  const [editing, setEditing] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [pushNonce, setPushNonce] = useState(0);
  // The report builders ride in their own chunk; the factories below
  // ask for a beat if a print lands before the chunk does.
  const [reportMods, setReportMods] = useState<ReportsMod | null>(null);
  useEffect(() => {
    let alive = true;
    import('@/lib/studio/breakdown-reports')
      .then((m) => { if (alive) setReportMods(m); })
      .catch(() => { /* the factories surface the miss on demand */ });
    return () => { alive = false; };
  }, []);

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
  useOwnsLead(focus.state !== 'loading' && focus.state !== 'unphased');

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
      toast(changed ? `Budget updated from the breakdown: ${money(total)}${basis} across ${n} categor${n === 1 ? 'y' : 'ies'}.` : 'The budget already matches the breakdown.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update the budget. Try again.', 'error');
    } finally {
      setPushing(false);
    }
  };

  const onFocusAction = (a: FocusAction) => {
    if (a === 'push-budget') void pushToBudget();
    else if (a === 'categories') setEditing(true);
    else { setMode('category'); setQ(''); setStatus(elements.some((e) => e.status === 'needed') ? 'needed' : 'sourcing'); }
  };

  const printSheets = async () => {
    const [{ breakdownDoc }, { printDocument }] = await Promise.all([
      import('@/lib/studio/breakdown-print'),
      import('@/lib/print/print'),
    ]);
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
    if (!ok) toast('Could not open the print dialog. Try again, or print from your browser’s menu.', 'error');
  };

  const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const reportHead = () => ({ project: project.title, accent: project.accent_color, logo: project.logo_url, generated: today() });

  // What is on screen: the status filter and the search narrow the element report too.
  const elementReport = () => {
    if (!reportMods) throw new Error('The report is still loading. Try again in a moment.');
    reportMods.assertReportRead([['the breakdown', bd.status], ['the scenes', scenes.status]]);
    return reportMods.elementReportDoc({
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
    if (!reportMods) throw new Error('The report is still loading. Try again in a moment.');
    // Without the records the report would show places as having no address.
    reportMods.assertReportRead([['the scenes', scenes.status], ['the locations’ records', places.status]]);
    const nameOfId = new Map(places.rows.map((r) => [r.id, r.name]));
    return reportMods.locationReportDoc({
      ...reportHead(),
      records: places.rows.map((r) => ({ name: r.name, address: r.address, status: LOCATION_STATUS.find((x) => x.id === r.status)?.label })),
      scenes: scenes.rows.map((sc) => ({
        number: sc.scene_number, heading: sc.heading ?? sc.title ?? '', place: (sc.location_id ? nameOfId.get(sc.location_id) : undefined) ?? sc.location ?? '',
        kind: STRIP_LABEL[stripKind(sc)], eighths: eighthsOf(sc.est_duration), day: sc.shoot_day ?? 1, cast: castOfScene(sc),
      })),
    });
  };

  // The scene sheets as grouped for movement (Run C): script order, shoot
  // day, or location — sticky headers name the group being scrolled through.
  const placeOf = placeResolver(places.rows);
  const unsplit = isUnsplitBoard(scenes.rows);
  const sheetGroups = sheetGroup === 'order'
    ? (scenes.rows.length ? [{ key: 'order', label: 'Script order', items: scenes.rows }] : [])
    : groupLongList(
        [...scenes.rows].sort((a, b) => a.scene_number - b.scene_number),
        (sc) => (sheetGroup === 'day' ? String(sc.shoot_day ?? 1) : placeOf(sc)),
        (key) => (sheetGroup === 'day' ? (unsplit ? 'Not split into days yet' : `Day ${key}`) : key || 'No location'),
        sheetGroup === 'day' ? (a, b) => Number(a) - Number(b) : (a, b) => a.localeCompare(b),
      );
  // Category mode: jump to an element by name, open it, and bring its row into view.
  const jumpToElement = (query: string): boolean => {
    const list = [...categories].sort((a, b) => a.position - b.position).flatMap((c) => elements.filter((e) => e.category_id === c.id));
    const at = findJumpTarget(list.map((e) => ({ label: e.name, heading: e.name })), query);
    if (at < 0) return false;
    const el = list[at];
    setQ(''); setStatus('all'); setOpenId(el.id);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>('[data-element-row="' + el.id + '"] button');
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row?.focus({ preventScroll: true });
    }));
    return true;
  };
  const jumpToScene = (query: string): boolean => {
    const at = findJumpTarget(scenes.rows.map((sc) => ({ label: sceneLabel(sc), heading: sc.heading ?? sc.title ?? '' })), query);
    if (at < 0) return false;
    const sc = scenes.rows[at];
    setMode('scene');
    attendScene(sc);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const sheet = document.getElementById(`bd-scene-${sc.id}`);
      sheet?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      sheet?.focus({ preventScroll: true });
    }));
    return true;
  };

  // The group-by tabs stand on their own const: with nothing tagged yet they are also shown over the empty
  // state, because the By scene sheets (and their doubtful-read notes) must stay reachable before anything
  // is tagged — a doubtful scene is exactly the one whose tags may all be missing.
  const groupTabs = (
    <SegmentedControl label="Group by" layoutId="breakdown-group" value={mode} onChange={setMode} options={[
      { value: 'category', label: 'By category' },
      { value: 'scene', label: 'By scene' },
      { value: 'day', label: 'Cost by day' },
    ]} />
  );

  if (bd.status === 'loading' && !categories.length) {
    return <Skeleton label="Loading the breakdown" height={240} radius="md" />;
  }

  return (
    <div>
      <ToolHeader icon={<Tags size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.breakdown} title="Breakdown"
        purpose="Everything each scene needs, by category, scene or day: sourced, priced and printed from here."
        accent={project.accent_color}
        summary={<>{elements.length} elements · {ready} ready · {money(total)} estimated{unpriced > 0 ? ` · ${unpriced} unpriced` : ''}</>}
        progress={elements.length ? { value: ready, of: elements.length, label: 'ready' } : null} />
      <BreakdownFocus focus={focus} projectId={project.id} onAction={onFocusAction} readinessHref="/studio?tab=production&view=readiness" />
      {budgetNow && !budgetNow.lines && <ErrorBar message="Could not read the budget, so nothing is said about it here." onRetry={() => setBudgetAttempt((n) => n + 1)} />}
      <div className={v.top}>
        <StatStrip items={[
          { value: elements.length, label: 'Elements' },
          { value: `${elements.length ? Math.round((ready / elements.length) * 100) : 0}%`, label: 'Ready' },
          { value: money(total), label: 'Est. cost' },
          unpriced > 0 && { value: unpriced, label: 'Unpriced' },
        ]} />
        <span className={v.spacer} />
        <Button variant="quiet" size="sm" onClick={() => setEditing(true)} leftIcon={<Settings2 aria-hidden />}>Categories & rates</Button>
        <Button variant="quiet" size="sm" onClick={pushToBudget} disabled={pushing || !elements.length} isLoading={pushing} title="Write the breakdown’s cost per category into the project budget" leftIcon={<DollarSign aria-hidden />}>{pushing ? 'Updating…' : 'Push to budget'}</Button>
        <Button variant="quiet" size="sm" onClick={printSheets} disabled={!scenes.rows.length} leftIcon={<Printer aria-hidden />}>Breakdown sheets</Button>
      </div>
      <div className={v.top} role="group" aria-label="Reports">
        <span className={s.hint}>Element report</span>
        <PrintButton label="the element report" build={elementReport} />
        <span className={s.hint}>Location report</span>
        <PrintButton label="the location report" build={locationReport} />
      </div>

      <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={['breakdown']} place="breakdown" isOwner={isOwner} style={{ marginBottom: 16 }} />

      <ScriptSuggestions projectId={project.id} bd={bd} scenes={scenes.rows} sceneLines={sceneLines} castOf={castOfScene} doubtful={doubtfulSceneOrdinals} />

      {elements.length === 0 && mode === 'category' ? (
        <>
          <div className={v.filters}>{groupTabs}</div>
          <EmptyState
            icon={<Tags size={26} />}
            title="Nothing broken down yet"
            subtitle="Tag what each scene needs in the script (Ctrl+Shift+B)."
            action={scriptId ? <Link href={`/editor?view=write&script=${scriptId}`} className={s.btnPrimary}><PenLine size={12} /> Break down the script</Link> : undefined}
          />
        </>
      ) : (
        <>
          <div className={v.filters}>
            {groupTabs}
            <FilterBar label="Filter by status" groups={[{ name: 'Status', value: status, onChange: setStatus, options: (['all', ...ELEMENT_STATUSES] as const).map((st) => ({
              value: st,
              label: <>{st !== 'all' && <span className={cx(v.status, v[`status_${st}`])} aria-hidden />}{st === 'all' ? 'All' : STATUS_LABEL[st]}</>,
              count: st === 'all' ? elements.length : elements.filter((e) => e.status === st).length,
            })) }]} />
            <Input id="bd-search" size="sm" aria-label="Find an element" className={v.search} placeholder="Find an element…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>

          {mode === 'category' && elements.length >= 12 && (
            <LongListNav className={v.sheetNav} label="Element list" jumpLabel="Jump to element" jumpPlaceholder="Jump to element… (lantern)" missLabel="No element matches"
              onJump={jumpToElement} density={density} onDensity={setDensity} />
          )}
          {mode === 'scene' && (
            <LongListNav
              className={v.sheetNav}
              label="Scene sheets"
              jumpLabel="Jump to scene"
              jumpPlaceholder="Jump to scene… (12, cave)"
              onJump={jumpToScene}
              density={density}
              onDensity={setDensity}
              groups={[{ name: 'Group sheets', value: sheetGroup, onChange: (v) => setSheetGroup(v as typeof sheetGroup), options: [
                { value: 'order', label: 'Script order' },
                { value: 'day', label: 'Day' },
                { value: 'location', label: 'Location' },
              ] }]}
            />
          )}
          <div className={cx(v.layout, open && v.layoutOpen)}>
            {mode === 'category' ? (
              <div className={cx(v.cats, density === 'compact' && v.compactCats)} onKeyDown={longListKeyDown}>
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
                            <li key={e.id} data-element-row={e.id}>
                              <PillZone descriptor={{ module: 'studio', title: e.name, fields: [{ label: 'Category', value: c.label }, { label: 'Status', value: STATUS_LABEL[e.status] }, { label: 'Scenes', value: where.length ? where.map((x) => sceneLabel(x)).join(' · ') : 'Not in this script' }], actions: [
                                { id: `open-element-${e.id}`, slot: 'open', label: openId === e.id ? 'Close element' : '→ Open element', onClick: () => toggleElement(e.id) },
                              ] }}>
                              <ListRow selected={openId === e.id} onClick={() => toggleElement(e.id)}
                                lead={<span className={cx(v.status, v[`status_${e.status}`])} aria-hidden />}
                                title={<>{e.name}<span className="sr-only">, {STATUS_LABEL[e.status]}</span></>}
                                sub={<>{where.length ? `Sc ${where.map((x) => sceneLabel(x)).join(' · ')}` : 'Not in this script'}{owner ? ` · ${owner}` : ''}</>}
                                end={e.cost != null ? money(e.cost) : c.unit_cost ? `${money(c.unit_cost)}*` : '—'} />
                              </PillZone>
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
                  <section key={day} className={v.sheet} aria-label={unsplit ? 'Cost, days not split yet' : `Day ${day} cost`}>
                    <div className={v.sheetHead}>
                      <span className={v.sheetNum}>{day}</span>
                      <span className={v.sheetHeading}>{unsplit ? 'Not split into days yet' : `Day ${day}`} · {sceneIds.length} {sceneIds.length === 1 ? 'scene' : 'scenes'}</span>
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
                        const following = followScene?.sceneId === id;
                        return <li key={id} id={`bd-day-scene-${id}`} className={cx(v.rowSub, following && v.follow)} aria-current={following ? 'location' : undefined} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}><span>{sceneLabel(sc)}. {sc.heading ?? sc.title}</span><span>{money(c?.amount ?? 0)}</span></li>;
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <div className={cx(v.sheets, density === 'compact' && v.compact)} onKeyDown={longListKeyDown}>
                {sheetGroups.map((group) => (
                <div key={group.key || 'none'} className={v.sheetGroup}>
                  <h3 className={v.sheetGroupHead}>{group.label}<span className={v.sheetGroupCount}>{group.items.length} scene{group.items.length === 1 ? '' : 's'}</span></h3>
                {group.items.map((sc) => {
                  const ids = new Set(bd.tags.rows.filter((t) => t.scene_id === sc.id).map((t) => t.element_id));
                  const cast = castOfScene(sc);
                  const castCat = categories.find((c) => c.key === 'cast');
                  const boxes = [...categories].sort((a, b) => a.position - b.position)
                    .map((c) => ({ c, items: elements.filter((e) => ids.has(e.id) && e.category_id === c.id && visible(e)) }))
                    .filter((x) => x.items.length || (x.c.id === castCat?.id && cast.length));
                  const following = followScene?.sceneId === sc.id;
                  return (
                    <section key={sc.id} id={`bd-scene-${sc.id}`} tabIndex={-1} data-longlist-row className={cx(v.sheet, following && v.follow)} aria-label={`Scene ${sceneLabel(sc)}`} aria-current={following ? 'location' : undefined} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) attendScene(sc); }}>
                      {/* Selecting the sheet's head attends to the scene: in a linked split the script's caret follows. Inner controls keep their own clicks. */}
                      <div className={v.sheetHead} onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button, a, input, select, textarea, [role="button"]')) return;
                        attendScene(sc);
                      }}>
                        <span className={v.sheetNum}>{sceneLabel(sc)}</span>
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
                                {items.map((e) => (
                                  <PillZone key={e.id} descriptor={{ module: 'studio', title: e.name, fields: [{ label: 'Category', value: c.label }, { label: 'Status', value: STATUS_LABEL[e.status] }], actions: [
                                    { id: `open-element-${e.id}`, slot: 'open', label: '→ Open element', onClick: () => setOpenId(e.id) },
                                  ] }}>
                                    <Button variant="bare" type="button" className={v.boxItem} onClick={() => setOpenId(e.id)}>{e.name}</Button>
                                  </PillZone>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })}
                </div>
                ))}
              </div>
            )}

            {open && (
              <SideSheet label="Element details">
                <ElementCard
                  key={open.id}
                  element={open}
                  state={bd}
                  crew={crew}
                  scenes={(scenesOf.get(open.id) ?? []).map((sc) => ({ key: sc.id, label: sceneLabel(sc) }))}
                  scenesLabel={`In ${(scenesOf.get(open.id) ?? []).length} scene${(scenesOf.get(open.id) ?? []).length === 1 ? '' : 's'}`}
                  onClose={() => setOpenId(null)}
                  onNavigate={onNavigate}
                />
              </SideSheet>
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
      toast(e instanceof Error ? e.message : 'Could not save the category. Try again.', 'error');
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
      toast(e instanceof Error ? e.message : 'Could not add the category. Try again.', 'error');
    }
  };

  const remove = async (c: BreakdownCategory) => {
    const n = countOf(c.id);
    if (!await confirm({ title: `Delete “${c.label}”?`, message: n ? `Its ${n} element${n === 1 ? '' : 's'} come out of the breakdown too, off every scene. The script text is not changed. Ctrl/⌘ Z brings it back.` : 'It has no elements. Ctrl/⌘ Z brings it back.', confirmLabel: 'Delete category' })) return;
    try {
      await undoableDelete({ label: `Deleted the category “${c.label}”`,
        sources: [
          { table: 'breakdown_categories', column: 'id', value: c.id },
          { table: 'breakdown_elements', column: 'category_id', value: c.id },
          { table: 'scene_elements', column: 'element_id', fromTable: 'breakdown_elements' },
          { table: 'scene_state_elements', column: 'element_id', fromTable: 'breakdown_elements' },
        ],
        remove: () => breakdown.deleteCategory(c.id), after: () => Promise.all([bd.categories.reload(), bd.elements.reload()]), redoAfter: () => { bd.categories.removeLocal(c.id); return bd.elements.reload(); } });
      bd.categories.removeLocal(c.id);
      await bd.elements.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete the category. Try again.', 'error');
    }
  };

  return (
    <Modal title="Categories & rates" size="md" onClose={onClose} actions={<Button type="button" variant="primary" size="sm" onClick={onClose}>Done</Button>}>
      <p className={s.hint} style={{ marginTop: 0 }}>A unit cost prices any element in the category that has none of its own.</p>
      <div className={v.edRows}>
        {cats.map((c, i) => (
          <div key={c.id} className={v.edRow} data-testid="cat-row">
            <label className="sr-only" htmlFor={`cc-${c.id}`}>{c.label} colour</label>
            <input id={`cc-${c.id}`} type="color" className={cx(v.colorInput, v.edSw)} defaultValue={c.color} onBlur={(e) => { if (e.target.value !== c.color) void save(c, { color: e.target.value }); }} />
            <div className={v.edName}>
              <label className="sr-only" htmlFor={`cl-${c.id}`}>{c.label} name</label>
              <Input id={`cl-${c.id}`} size="sm" defaultValue={c.label} maxLength={60}
                onBlur={(e) => { const x = e.target.value.trim(); if (x && x !== c.label) void save(c, { label: x }); else e.target.value = c.label; }} />
            </div>
            <div className={v.edRate}>
              <label className="sr-only" htmlFor={`cu-${c.id}`}>{c.label} unit cost</label>
              <Input id={`cu-${c.id}`} size="sm" inputMode="decimal" defaultValue={c.unit_cost ? String(c.unit_cost) : ''} placeholder="$ each"
                onBlur={(e) => { const n = e.target.value.trim() === '' ? 0 : Number(e.target.value.replace(/[^0-9.]/g, '')); if (Number.isFinite(n) && n !== c.unit_cost) void save(c, { unit_cost: n }); }} />
            </div>
            <div className={v.edCount} data-testid="cat-count">{countOf(c.id)} element{countOf(c.id) === 1 ? '' : 's'}</div>
            <div className={v.edActions}>
              <Button type="button" variant="icon" size="sm" aria-label={`Move ${c.label} up`} disabled={i === 0} onClick={() => void move(i, -1)}><ArrowUp size={14} /></Button>
              <Button type="button" variant="icon" size="sm" aria-label={`Move ${c.label} down`} disabled={i === cats.length - 1} onClick={() => void move(i, 1)}><ArrowDown size={14} /></Button>
              {isOwner && <Button type="button" variant="icon" size="sm" aria-label={`Delete ${c.label}`} onClick={() => void remove(c)}><Trash2 size={14} /></Button>}
            </div>
          </div>
        ))}
        <div className={v.edAdd}>
          <label className="sr-only" htmlFor="cc-new">New category colour</label>
          <input id="cc-new" type="color" className={v.colorInput} value={color} onChange={(e) => setColor(e.target.value)} />
          <div>
            <label className="sr-only" htmlFor="cl-new">New category name</label>
            <Input id="cl-new" size="sm" value={label} maxLength={60} placeholder="New category, e.g. Weapons" onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} />
          </div>
          <Button type="button" variant="quiet" size="sm" onClick={() => void add()} disabled={!label.trim()}><Plus size={12} aria-hidden /> Add</Button>
        </div>
      </div>
    </Modal>
  );
}
