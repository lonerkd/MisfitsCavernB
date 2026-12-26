'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import Link from 'next/link';
import { ChefHat, PenLine, Plus, Trash2, Users } from 'lucide-react';
import { useProject } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { useCallSheetCalls, useCallSheets, useShootDays } from '@/lib/studio';
import { firstMealBy, mealIsLate, mealSuggestion } from '@/lib/studio/meal-plan';
import { effectiveRules, hoursText } from '@/lib/industry/rules';
import { useStudio } from '../StudioContext';
import { setMealPlan } from '@/lib/supabase/progress';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { pushUndo, undoOrigin, UndoRefused } from '@/lib/os/undo';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import type { ProjectSettings } from '@/lib/types/settings';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { PrintButton } from '@/components/ui/PrintButton';
import { cateringDoc } from '@/lib/studio/catering-print';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type MealStatus = 'planned' | 'ordered' | 'delivered';

interface MealPlan {
  headcount: number;
  mealTime: string;
  dietary: string;
  vendor: string;
  notes: string;
  status: MealStatus;
}

const STATUS_LABEL: Record<MealStatus, string> = { planned: 'Planned', ordered: 'Ordered', delivered: 'Delivered' };
const STATUS_COLOR: Record<MealStatus, string> = { planned: 'var(--fg-dim)', ordered: 'var(--warn)', delivered: 'var(--ok)' };

const CHANGED = 'That meal plan changed on another device, and now shows the latest.';

export function CateringView() {
  const { project, scriptId } = useStudio();
  const { refreshProject } = useProject();
  const shootDays = useShootDays(project.id);
  const sheets = useCallSheets(project.id);
  const calls = useCallSheetCalls(project.id);
  const { toast } = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  // Read after a save returns: another day may have been opened while it ran.
  const openDay = useRef<string | null>(null);
  useEffect(() => { openDay.current = editing; }, [editing]);
  // What the person was looking at when they started editing: a save only replaces that.
  const [seen, setSeen] = useState<MealPlan | null>(null);
  const [draft, setDraft] = useState<MealPlan>({ headcount: 0, mealTime: '', dietary: '', vendor: '', notes: '', status: 'planned' });

  const settings = (project.settings ?? {}) as ProjectSettings;
  const catering = settings.catering ?? {};
  const { mealAfterHours } = effectiveRules(settings.industry_rules);

  const datedDays = useMemo(() => shootDays.rows.filter((d) => d.shoot_date).sort((a, b) => (a.shoot_date ?? '').localeCompare(b.shoot_date ?? '')), [shootDays.rows]);

  if (shootDays.status !== 'loading' && datedDays.length === 0) {
    return (
      <EmptyState
        icon={<ChefHat size={26} />}
        title="No dated shoot days yet"
        subtitle="Set dates on the schedule to plan meals."
        action={scriptId ? <Link href="/studio?tab=production&view=schedule" className={s.btnPrimary}><PenLine size={12} /> Open schedule</Link> : undefined}
      />
    );
  }

  const save = async (dayKey: string, plan: MealPlan, was: MealPlan | null, fromForm = false) => {
    try {
      const result = await setMealPlan(project.id, dayKey, plan, was);
      await refreshProject(project.id);
      if (result.status !== 'conflict') { toast('Meal plan saved', 'success'); return; }
      // Keep what was typed, unless another day is open now: saving again is then a choice to replace the other plan.
      const reopen = fromForm && openDay.current === null;
      if (reopen) { setDraft(plan); setSeen(result.plan); setEditing(dayKey); }
      toast(reopen ? `${CHANGED} Save again to replace it with yours.` : CHANGED, 'error');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'error');
    }
  };

  const remove = async (dayKey: string, had: MealPlan) => {
    const origin = undoOrigin();
    try {
      const result = await setMealPlan(project.id, dayKey, null, had);
      if (result.status === 'saved') {
        pushUndo('Removed a meal plan', async () => {
          const back = await setMealPlan(project.id, dayKey, had, null);
          if (back.status === 'conflict') throw new UndoRefused('That day has a meal plan again.');
          await refreshProject(project.id);
        }, origin);
      }
      await refreshProject(project.id);
      if (result.status === 'saved') toast('Meal plan removed. Ctrl/⌘ Z brings it back.', 'success');
      if (result.status === 'conflict') toast(CHANGED, 'error');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not remove', 'error');
    }
  };

  const startEdit = (dayKey: string) => {
    const existing = catering[dayKey];
    setDraft(existing ?? { headcount: 0, mealTime: '', dietary: '', vendor: '', notes: '', status: 'planned' });
    setSeen(existing ?? null);
    setEditing(dayKey);
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<ChefHat size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.catering} title="Catering & meals" purpose="Meals and dietary needs for each shoot day." summary={<>{Object.keys(catering).length} of {datedDays.length} planned</>}
        actions={Object.keys(catering).length > 0 ? <PrintButton label="the meal plan" build={() => cateringDoc({
          project: project.title, accent: project.accent_color, logo: project.logo_url,
          generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
          days: datedDays.map((d) => {
            const plan = catering[String(d.day_number)];
            const call = sheets.rows.find((x) => x.shoot_day === d.day_number)?.general_call;
            return { day: d.day_number, date: d.shoot_date, plan: plan ? { ...plan, late: mealIsLate(plan.mealTime, call, mealAfterHours) } : null };
          }),
        })} /> : undefined} />

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {datedDays.map((day) => {
          const key = String(day.day_number);
          const plan = catering[key];
          const isEditing = editing === key;
          const fromSheet = mealSuggestion(day.day_number, sheets.rows, calls.rows, mealAfterHours);
          const differs = !!fromSheet && !!plan && plan.headcount !== fromSheet.headcount;
          // The deadline stands on the sheet's call time, whether or not anyone is listed on it yet.
          const call = sheets.rows.find((x) => x.shoot_day === day.day_number)?.general_call;
          const late = !!plan && mealIsLate(plan.mealTime, call, mealAfterHours);
          return (
            <li key={day.id} className={s.panel} style={{ padding: 12 }}>
              <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: plan || isEditing ? 8 : 0 }}>
                <span style={{ fontFamily: 'var(--display)', fontSize: '1.05rem' }}>Day {day.day_number}</span>
                <span className={s.hint}>{day.shoot_date ? new Date(day.shoot_date + 'T00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) : ''}</span>
                {plan && !isEditing && (
                  <>
                    <span className={s.hint} style={{ marginLeft: 'auto' }}>
                      <Users size={12} style={{ verticalAlign: -2 }} /> {plan.headcount} · {plan.mealTime || 'no time'}
                    </span>
                    <span style={{ color: STATUS_COLOR[plan.status], fontSize: 12, fontWeight: 600 }}>{STATUS_LABEL[plan.status]}</span>
                  </>
                )}
                {!isEditing && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => startEdit(key)}>
                    {plan ? 'Edit' : <><Plus size={12} /> Plan meal</>}
                  </Button>
                )}
                {plan && !isEditing && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => void remove(key, plan)} aria-label="Remove meal plan">
                    <Trash2 size={12} />
                  </Button>
                )}
              </div>

              {fromSheet && !isEditing && (!plan || differs) && (
                <div className={s.row} role="note" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6, fontSize: 12, color: differs ? 'var(--warn)' : 'var(--fg-dim)' }}>
                  <span>{differs ? 'The call sheet has ' + fromSheet.headcount + ' called; this plan says ' + plan!.headcount + '.' : 'The call sheet has ' + fromSheet.headcount + ' called' + (fromSheet.mealTime ? ', first meal by ' + fromSheet.mealTime + ' (' + hoursText(mealAfterHours) + ' after the ' + fromSheet.generalCall?.replace(/(\d:\d\d):\d\d$/, '$1') + ' call).' : '.')}</span>
                  <Button type="button" variant="quiet" size="sm" onClick={() => void save(key, { headcount: fromSheet.headcount, mealTime: plan?.mealTime || fromSheet.mealTime, dietary: plan?.dietary ?? '', vendor: plan?.vendor ?? '', notes: plan?.notes ?? '', status: plan?.status ?? 'planned' }, plan ?? null)}>{plan ? 'Update headcount' : 'Use these'}</Button>
                </div>
              )}

              {late && !isEditing && (
                <div role="note" style={{ marginBottom: 6, fontSize: 12, color: 'var(--warn)' }}>
                  {plan!.mealTime} is after the first meal deadline of {firstMealBy(call, mealAfterHours)} ({hoursText(mealAfterHours)} after the {call?.replace(/(\d:\d\d):\d\d$/, '$1')} call).
                </div>
              )}

              {plan && !isEditing && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                  {plan.vendor && <span className={s.hint}>Vendor: {plan.vendor}</span>}
                  {plan.dietary && <span className={s.hint}>Dietary: {plan.dietary}</span>}
                  {plan.notes && <span className={s.hint}>{plan.notes}</span>}
                </div>
              )}

              {isEditing && (
                <form className={s.stack} style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); setEditing(null); void save(key, draft, seen, true); }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                    <label className={s.stack} style={{ gap: 4 }}>
                      <span className={s.hint}>Headcount</span>
                      <Input type="number" min={0} size="sm" value={draft.headcount} onChange={(e) => setDraft({ ...draft, headcount: Number(e.target.value) || 0 })} />
                    </label>
                    <label className={s.stack} style={{ gap: 4 }}>
                      <span className={s.hint}>Meal time</span>
                      <Input size="sm" placeholder="12:30" value={draft.mealTime} onChange={(e) => setDraft({ ...draft, mealTime: e.target.value })} />
                    </label>
                    <label className={s.stack} style={{ gap: 4 }}>
                      <span className={s.hint}>Vendor</span>
                      <Input size="sm" placeholder="Caterer name" value={draft.vendor} onChange={(e) => setDraft({ ...draft, vendor: e.target.value })} />
                    </label>
                    <span className={s.stack} style={{ gap: 4 }}>
                      <span className={s.hint}>Status</span>
                      <SteppedDisc compact label="Meal status" value={draft.status}
                        options={(['planned', 'ordered', 'delivered'] as MealStatus[]).map((st) => ({ value: st, label: STATUS_LABEL[st] }))}
                        onChange={(st) => setDraft({ ...draft, status: st })} />
                    </span>
                  </div>
                  <label className={s.stack} style={{ gap: 4 }}>
                    <span className={s.hint}>Dietary requirements</span>
                    <Input size="sm" placeholder="e.g. 2 vegetarian, 1 gluten-free" value={draft.dietary} onChange={(e) => setDraft({ ...draft, dietary: e.target.value })} />
                  </label>
                  <label className={s.stack} style={{ gap: 4 }}>
                    <span className={s.hint}>Notes</span>
                    <Textarea  rows={2} placeholder="Menu, allergies, delivery location…" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
                  </label>
                  <div className={s.row} style={{ gap: 8 }}>
                    <Button type="submit" variant="primary" size="sm">Save</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
                  </div>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      <p className={s.hint} style={{ fontSize: 11 }}>
        Meal plans are stored with the project. Catering expenses can be tracked in Office › Money.
      </p>
    </div>
  );
}
