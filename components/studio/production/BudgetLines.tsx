'use client';

import { VerticalFadeScroller } from '@/components/ui/fades';
import { undoableDelete } from '@/lib/os/undo-rows';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { breakdown, costByCategory } from '@/lib/breakdown';
import { addBudgetItem, deleteBudgetItem } from '@/lib/supabase/project-hub';
import { createJob, getBudgetItemIdsWithJobs } from '@/lib/supabase/jobs';
import { loadCrafts, suggestCraft } from '@/lib/crafts/crafts';
import { announceProgressChange } from '@/lib/supabase/progress';
import { money, type BudgetItem } from '@/lib/studio';
import { fxRateOf, plannedInProject } from '@/lib/studio/money';
import { lineCost, perDiemAmount } from '@/lib/studio/fringes';
import { addFringe, addPerDiem, deleteFringe, listFringeLinks, listFringes, setLineFringe, type BudgetFringe } from '@/lib/supabase/budget-fringes';
import { useLoad } from '@/lib/hooks/useLoad';
import { templateTotal, type BudgetTemplate } from '@/lib/studio/budget-templates';
import { applyBudgetTemplate, listBudgetTemplates, setBudgetAboveTheLine } from '@/lib/supabase/budget-templates';
import s from '../studio.module.css';
import { ErrorBar } from '../ui';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

/**
 * The budget's lines, made and kept here: the one budget in the suite (it used to be a second panel on the project page).
 * Add a line, remove one, post one as an open Jobs listing, or let the breakdown write its own lines from the cost of its
 * elements. What was paid is not typed here: it follows the spend below (purchase orders and expenses).
 */
const LINE_CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP', 'AUD', 'JPY'];

export function BudgetLines({ projectId, userId, lines, onChange, projectCurrency = 'CAD' }: {
  projectId: string;
  userId: string | null;
  lines: BudgetItem[];
  onChange: () => void;
  projectCurrency?: string;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [lineCurrency, setLineCurrency] = useState('');
  const [lineFx, setLineFx] = useState('');
  const [busy, setBusy] = useState(false);
  // Which lines are already on the Jobs board, and for which project that was read. Until then (and after a failed read)
  // it is unknown, not none: posting a line that only looks unposted would put it on the board twice.
  const [postedRead, setPosted] = useState<{ project: string; ids: Set<string> } | null>(null);
  const [postedFailed, setPostedFailed] = useState(false);
  const [postedAttempt, setPostedAttempt] = useState(0);
  const posted = postedRead?.project === projectId ? postedRead.ids : null;
  const [posting, setPosting] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const empty = lines.length === 0;
  // Fringes (a project's own named rates) and which are applied to which line; per diems (days x rate x people).
  const [fringes, setFringes] = useState<BudgetFringe[]>([]);
  const [applied, setApplied] = useState<Set<string>>(new Set());   // "lineId:fringeId"
  const [fringesFailed, setFringesFailed] = useState(false);
  const [fName, setFName] = useState('');
  const [fPercent, setFPercent] = useState('');
  const [fCap, setFCap] = useState('');
  const [pdName, setPdName] = useState('');
  const [pdDays, setPdDays] = useState('');
  const [pdRate, setPdRate] = useState('');
  const [pdPeople, setPdPeople] = useState('1');

  // A read that finishes after the view is gone must not set state (it also failed the unit run now and then, with the page already torn down).
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const loadFringes = () => Promise.all([listFringes(projectId), listFringeLinks(projectId)]).then(
    ([f, links]) => { if (mounted.current) { setFringes(f); setApplied(new Set(links.map((l) => `${l.budget_item_id}:${l.fringe_id}`))); setFringesFailed(false); } },
    () => { if (mounted.current) setFringesFailed(true); },
  );
  useEffect(() => { void loadFringes(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, lines]);

  // The starting points are only fetched when the budget is empty (that is the only time they are offered).
  const templateRead = useLoad(empty ? 'budget-templates' : null, listBudgetTemplates);
  const templates = templateRead.data;

  useEffect(() => {
    let live = true;
    getBudgetItemIdsWithJobs(projectId).then(
      (ids) => { if (live) { setPosted({ project: projectId, ids }); setPostedFailed(false); } },
      () => { if (live) { setPosted(null); setPostedFailed(true); } },
    );
    return () => { live = false; };
  }, [projectId, postedAttempt]);

  const changed = () => { announceProgressChange(projectId); onChange(); };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = category.trim();
    if (!name || busy) return;
    // A line in another currency stores the rate it was written at (slice 4); a line in the project's own needs none.
    const fx = lineCurrency && lineCurrency !== projectCurrency
      ? { currency: lineCurrency, fxRate: lineFx.trim() === '' ? null : Number(lineFx) }
      : null;
    if (fx && fx.fxRate != null && (!Number.isFinite(fx.fxRate) || fx.fxRate <= 0)) { toast('The fx rate is a number above 0: project dollars per 1 of the line’s currency.', 'error'); return; }
    setBusy(true);
    try { await addBudgetItem(projectId, userId, name, Number(amount || 0), fx); setCategory(''); setAmount(''); setLineCurrency(''); setLineFx(''); changed(); }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t add the line.', 'error'); }
    finally { setBusy(false); }
  };

  const addFringeRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const percent = Number(fPercent);
    const cap = fCap.trim() === '' ? null : Number(fCap);
    if (!fName.trim() || !Number.isFinite(percent) || percent < 0 || percent > 100 || (cap != null && (!Number.isFinite(cap) || cap < 0)) || busy) return;
    setBusy(true);
    try { await addFringe(projectId, userId, fName, percent, cap); setFName(''); setFPercent(''); setFCap(''); await loadFringes(); }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t add the fringe.', 'error'); }
    finally { setBusy(false); }
  };

  const removeFringe = async (f: BudgetFringe) => {
    if (!await confirm(`Delete the fringe "${f.name}"? It comes off every line that carries it. Ctrl/⌘ Z brings it back.`)) return;
    try {
      await undoableDelete({ label: `Deleted the fringe “${f.name}”`, sources: [{ table: 'budget_fringes', column: 'id', value: f.id }, { table: 'budget_item_fringes', column: 'fringe_id', value: f.id, orderBy: 'budget_item_id' }],
        remove: () => deleteFringe(f.id), after: async () => { await loadFringes(); changed(); }, redoAfter: async () => { await loadFringes(); changed(); } });
      await loadFringes(); changed();
    }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t delete the fringe.', 'error'); }
  };

  const toggleFringe = async (line: BudgetItem, f: BudgetFringe, on: boolean) => {
    try { await setLineFringe(projectId, line.id, f.id, on); await loadFringes(); changed(); }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t change the fringe.', 'error'); }
  };

  const addPerDiemLine = async (e: React.FormEvent) => {
    e.preventDefault();
    const [days, rate, people] = [Number(pdDays), Number(pdRate), Number(pdPeople)];
    if (!pdName.trim() || ![days, rate, people].every((x) => Number.isFinite(x) && x >= 0) || busy) return;
    setBusy(true);
    try { await addPerDiem(projectId, userId, pdName, days, rate, people); setPdName(''); setPdDays(''); setPdRate(''); setPdPeople('1'); changed(); }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t add the per diem.', 'error'); }
    finally { setBusy(false); }
  };

  const startFrom = async (t: BudgetTemplate) => {
    if (starting) return;
    setStarting(t.id);
    try { const n = await applyBudgetTemplate(projectId, userId, t); toast(`Started the budget from ${t.name}: ${n} lines added`, 'success'); changed(); }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t start the budget from this template.', 'error'); }
    finally { setStarting(null); }
  };

  const setAbove = async (line: BudgetItem, above: boolean) => {
    try { await setBudgetAboveTheLine(line.id, above); changed(); }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t move the line.', 'error'); }
  };

  const remove = async (line: BudgetItem) => {
    if (!await confirm(`Delete the budget line "${line.category}"? Ctrl/⌘ Z brings it back.`)) return;
    try {
      await undoableDelete({ label: `Deleted the budget line “${line.category}”`,
        sources: [
          { table: 'budget_items', column: 'id', value: line.id },
          { table: 'budget_item_fringes', column: 'budget_item_id', value: line.id, orderBy: 'fringe_id' },
          { table: 'expenses', column: 'budget_item_id', value: line.id, relink: true },
          { table: 'jobs', column: 'budget_item_id', value: line.id, relink: true },
        ],
        remove: () => deleteBudgetItem(line.id), after: async () => { await loadFringes(); changed(); }, redoAfter: async () => { await loadFringes(); changed(); } });
      changed();
    }
    catch (err) { toast((err as { message?: string })?.message || 'Couldn’t delete the line.', 'error'); }
  };

  const postJob = async (line: BudgetItem) => {
    if (!userId || !posted || posted.has(line.id)) return;
    setPosting(line.id);
    try {
      // The job's craft: the one this line is about (a job needs one from the crafts list).
      const craft = suggestCraft(line.category, await loadCrafts());
      await createJob(projectId, userId, line.category.replace(/^Breakdown · /, ''), craft, '', Number(line.amount) || undefined, line.id);
      setPosted((prev) => (prev?.project === projectId ? { project: projectId, ids: new Set(prev.ids).add(line.id) } : prev));
      toast(`Posted "${line.category}" to the Jobs board`, 'success');
    } catch (err) {
      toast((err as { message?: string })?.message || 'Couldn’t post this as a job', 'error');
    } finally { setPosting(null); }
  };

  // The breakdown's lines come from the breakdown itself: each element's cost, or its category's unit cost.
  const syncFromBreakdown = async () => {
    setBusy(true);
    try {
      const [cats, els] = await Promise.all([breakdown.listCategories(projectId), breakdown.listElements(projectId)]);
      if (!els.length) { setNote('Nothing is tagged yet. Break the script down in the editor (tag mode) first.'); return; }
      const costs = costByCategory(cats, els);
      const r = await breakdown.syncBudget(projectId, costs.map((c) => ({ label: c.category.label, amount: c.amount })));
      const unpriced = costs.reduce((n, c) => n + c.unpriced, 0);
      setNote(`${els.length} elements · ${money(costs.reduce((n, c) => n + c.amount, 0))}${unpriced ? ` · ${unpriced} still unpriced` : ''}${r.added + r.updated + r.removed ? '' : ' · already up to date'}`);
      changed();
    } catch (err) { toast((err as { message?: string })?.message || 'Couldn’t read the breakdown.', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label="Budget lines" className={s.stack} style={{ gap: 10 }}>
      <div className={s.cardTitle}>Budget lines</div>
      {empty && templates && templates.length > 0 && (
        <div className={s.stack} style={{ gap: 8 }} role="group" aria-label="Start from a template">
          <div className={s.hint}>Start from a template. You can change every line afterwards.</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            {templates.map((t) => (
              <button key={t.id} type="button" className={s.panel} disabled={starting !== null} onClick={() => void startFrom(t)}
                aria-label={`Start from ${t.name}, ${money(templateTotal(t))}`}
                style={{ textAlign: 'left', padding: 12, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 4, color: 'inherit' }}>
                <span style={{ fontWeight: 600 }}>{t.name}</span>
                <span style={{ fontFamily: 'var(--display)', fontSize: '1.2rem' }}>{money(templateTotal(t))}</span>
                <span className={s.hint} style={{ margin: 0 }}>{t.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {empty && !!templateRead.error && <ErrorBar message="Couldn’t read the starting templates." onRetry={templateRead.reload} />}
      {fringesFailed && <ErrorBar message="Couldn’t read the fringes, so the ones on these lines may not be shown." onRetry={() => void loadFringes()} />}
      {postedFailed && lines.length > 0 && <ErrorBar message="Couldn’t read which lines are already on the Jobs board, so none can be posted." onRetry={() => setPostedAttempt((n) => n + 1)} />}
      {lines.length > 0 && (
        <VerticalFadeScroller maxHeight={lines.length > 12 ? '65dvh' : 'none'} aria-label={lines.length > 12 ? 'All budget lines' : undefined}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {lines.map((line) => {
            const isPosted = posted?.has(line.id) ?? false;
            return (
              <li key={line.id} className={s.panel} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {line.category}
                  {line.kind === 'per_diem' && <span className={s.hint} style={{ margin: '0 0 0 6px' }}>{Number(line.pd_days)} days × {money(Number(line.pd_rate))} × {Number(line.pd_people)} {Number(line.pd_people) === 1 ? 'person' : 'people'}</span>}
                  {line.kind === 'labour' && <span className={s.hint} style={{ margin: '0 0 0 6px' }}>{Number(line.lab_days)} {Number(line.lab_days) === 1 ? 'day' : 'days'} × {money(Number(line.lab_rate))} a day, from the schedule, kept by Labour below</span>}
                  {line.currency && line.currency.toUpperCase() !== projectCurrency.toUpperCase() && (
                    <span className={s.hint} style={{ margin: '0 0 0 6px' }}>
                      {line.currency} {money(lineCost(line))}{fxRateOf(line, projectCurrency) ? ` × ${Number(line.fx_rate)}` : ' · no rate stored, counted at face value'}
                    </span>
                  )}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', fontSize: 11, color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>
                  <DiscSwitch compact hideState label={`${line.category} is above the line`} text="Above the line" on={line.above_the_line} onChange={(next) => void setAbove(line, next)} />
                </span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-muted)' }}
                  title={Number(line.fringe_amount) ? `${money(Number(line.amount) || 0)} + ${money(Number(line.fringe_amount))} fringe` : undefined}>{money(line.currency && line.currency.toUpperCase() !== projectCurrency.toUpperCase() ? plannedInProject(line, projectCurrency) : lineCost(line))}</span>
                <Button type="button" variant="icon" size="sm" disabled={!posted || isPosted || posting === line.id} onClick={() => void postJob(line)}
                  aria-label={isPosted ? `${line.category} is already on the Jobs board` : `Post ${line.category} as a job`} title={!posted ? 'Not yet known whether this is on the Jobs board' : isPosted ? 'Already posted to Jobs' : 'Post this line as an open Jobs listing'}>
                  <Briefcase size={14} aria-hidden />
                </Button>
                <Button type="button" variant="icon" size="sm" onClick={() => void remove(line)} aria-label={`Delete ${line.category}`} title="Delete this line">
                  <Trash2 size={14} aria-hidden />
                </Button>
                {fringes.length > 0 && (
                  <div role="group" aria-label={`Fringes on ${line.category}`} style={{ flexBasis: '100%', display: 'flex', flexWrap: 'wrap', gap: '2px 12px' }}>
                    {fringes.map((f) => (
                      <span key={f.id} style={{ display: 'flex', alignItems: 'center', fontSize: 11, color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>
                        <DiscSwitch compact hideState label={`Apply ${f.name} to ${line.category}`} text={`${f.name} ${Number(f.percent)}%`}
                          on={applied.has(`${line.id}:${f.id}`)} onChange={(next) => void toggleFringe(line, f, next)} />
                      </span>
                    ))}
                    {Number(line.fringe_amount) > 0 && <span className={s.hint} style={{ margin: 0, fontSize: 11 }}>{money(Number(line.amount) || 0)} + {money(Number(line.fringe_amount))} fringe</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        </VerticalFadeScroller>
      )}
      <form onSubmit={add} className={s.row} style={{ gap: 8, flexWrap: 'wrap' }}>
        <label className="sr-only" htmlFor="budget-line-category">Category</label>
        <Input id="budget-line-category" size="sm" style={{ flex: '1 1 160px' }} placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
        <label className="sr-only" htmlFor="budget-line-amount">Planned amount</label>
        <Input id="budget-line-amount" size="sm" style={{ width: 120 }} type="number" min="0" step="any" placeholder="Planned $" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <label className="sr-only" htmlFor="budget-line-currency">Line currency</label>
        <Select id="budget-line-currency" size="sm" style={{ width: 96 }} value={lineCurrency} onChange={(e) => setLineCurrency(e.target.value)}
          title={`The line's currency. ${projectCurrency} is the project's`}>
          <option value="">{projectCurrency}</option>
          {LINE_CURRENCIES.filter((c) => c !== projectCurrency).map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        {lineCurrency && lineCurrency !== projectCurrency && (
          <>
            <label className="sr-only" htmlFor="budget-line-fx">Fx rate to {projectCurrency}</label>
            <Input id="budget-line-fx" size="sm" style={{ width: 130 }} type="number" min="0" step="any"
              placeholder={`${projectCurrency} per 1 ${lineCurrency}`} value={lineFx} onChange={(e) => setLineFx(e.target.value)} />
          </>
        )}
        <Button type="submit" variant="quiet" size="sm" disabled={!category.trim() || busy}><Plus size={12} aria-hidden /> Add line</Button>
      </form>
      <form onSubmit={addPerDiemLine} className={s.row} style={{ gap: 8, flexWrap: 'wrap' }} aria-label="Add a per diem">
        <label className="sr-only" htmlFor="budget-pd-name">Per diem name</label>
        <Input id="budget-pd-name" size="sm" style={{ flex: '1 1 160px' }} placeholder="Per diem or allowance" value={pdName} onChange={(e) => setPdName(e.target.value)} />
        <label className="sr-only" htmlFor="budget-pd-days">Days</label>
        <Input id="budget-pd-days" size="sm" style={{ width: 80 }} type="number" min="0" step="any" placeholder="Days" value={pdDays} onChange={(e) => setPdDays(e.target.value)} />
        <label className="sr-only" htmlFor="budget-pd-rate">Daily rate</label>
        <Input id="budget-pd-rate" size="sm" style={{ flex: '1 1 130px', minWidth: 0 }} type="number" min="0" step="any" placeholder="Daily rate $" value={pdRate} onChange={(e) => setPdRate(e.target.value)} />
        <label className="sr-only" htmlFor="budget-pd-people">People</label>
        <Input id="budget-pd-people" size="sm" style={{ width: 80 }} type="number" min="0" step="any" placeholder="People" value={pdPeople} onChange={(e) => setPdPeople(e.target.value)} />
        <span className={s.hint} style={{ margin: 0 }} aria-live="polite">{pdDays && pdRate ? `= ${money(perDiemAmount(pdDays, pdRate, pdPeople))}` : ''}</span>
        <Button type="submit" variant="quiet" size="sm" disabled={!pdName.trim() || pdDays === '' || pdRate === '' || busy}><Plus size={12} aria-hidden /> Add per diem</Button>
      </form>
      <div className={s.stack} style={{ gap: 6 }} role="group" aria-label="Fringes">
        <div className={s.hint}>Fringes: named rates you apply to lines (payroll tax, pension, vacation, a union rate). A cap limits one fringe on one line. Nothing is preset: type your own.</div>
        {fringes.length > 0 && (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {fringes.map((f) => (
              <li key={f.id} className={s.panel} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', fontSize: 12 }}>
                <span>{f.name} {Number(f.percent)}%{f.cap_per_line != null ? `, cap ${money(Number(f.cap_per_line))} a line` : ''}</span>
                <Button type="button" variant="icon" size="sm" onClick={() => void removeFringe(f)} aria-label={`Delete the fringe ${f.name}`} title="Delete this fringe"><Trash2 size={12} aria-hidden /></Button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addFringeRate} className={s.row} style={{ gap: 8, flexWrap: 'wrap' }} aria-label="Add a fringe">
          <label className="sr-only" htmlFor="budget-fringe-name">Fringe name</label>
          <Input id="budget-fringe-name" size="sm" style={{ flex: '1 1 160px' }} placeholder="Fringe name" value={fName} onChange={(e) => setFName(e.target.value)} />
          <label className="sr-only" htmlFor="budget-fringe-percent">Fringe percent</label>
          <Input id="budget-fringe-percent" size="sm" style={{ flex: '1 1 120px', minWidth: 0 }} type="number" min="0" max="100" step="any" placeholder="Percent %" value={fPercent} onChange={(e) => setFPercent(e.target.value)} />
          <label className="sr-only" htmlFor="budget-fringe-cap">Cap per line</label>
          <Input id="budget-fringe-cap" size="sm" style={{ flex: '1 1 220px', minWidth: 0 }} type="number" min="0" step="any" placeholder="Cap per line $ (optional)" value={fCap} onChange={(e) => setFCap(e.target.value)} />
          <Button type="submit" variant="quiet" size="sm" disabled={!fName.trim() || fPercent === '' || busy}><Plus size={12} aria-hidden /> Add fringe</Button>
        </form>
      </div>
      <Button type="button" variant="quiet" size="sm" onClick={() => void syncFromBreakdown()} disabled={busy}>Update from the breakdown</Button>
      <p className={s.hint} style={{ margin: 0 }}>
        {note ?? 'Writes one “Breakdown · …” line per category from the cost of its elements.'}{' '}
        <Link href="/studio?tab=production&view=breakdown" style={{ textDecoration: 'underline' }}>Open the breakdown</Link>
      </p>
    </section>
  );
}
