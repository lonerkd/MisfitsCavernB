'use client';

import { castingName, nameMapOf } from '@/lib/film/casting-names';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { money, useCharacters, useProjectLocations } from '@/lib/studio';
import { placeResolver } from '@/lib/film/places';
import { DEFAULT_DAY_CAPACITY_EIGHTHS } from '@/lib/studio/shoot-days';
import { buildBoard, dayOutOfDays } from '@/lib/studio/stripboard';
import { labourPlan, type LabourRow } from '@/lib/studio/labour';
import {
  listCastings, listCraftDefaults, listCrewRates, setCrewDayRate, syncLabourLines,
  type CastingLink, type CrewRate,
} from '@/lib/supabase/budget-labour';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import type { ProjectSettings } from '@/lib/types/settings';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

/**
 * Labour, priced (money slice 2): each cast and crew member's day rate — their own, or their craft's default — against
 * the days they work. Cast days come from the day out of days; everyone else works every shoot day. Writing the plan to
 * the budget makes one labour line per person, and writing again after the schedule moves brings them up to date.
 */
export function LabourSection({ crew, onChange }: { crew: Array<{ user_id: string; username: string }>; onChange: () => void }) {
  const { project, scenes, castOf, userId } = useStudio();
  const caps = useMyCapabilities(project.id);
  const canWrite = caps.can('budget.write');
  const { toast } = useToast();
  const places = useProjectLocations(project.id);
  const [data, setData] = useState<{ rates: CrewRate[]; defaults: Map<string, number | null>; castings: CastingLink[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  const [syncing, setSyncing] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    let live = true;
    Promise.all([listCrewRates(project.id), listCraftDefaults(), listCastings(project.id)])
      .then(([rates, defaults, castings]) => {
        if (!live) return;
        setData({ rates, defaults: new Map(defaults.map((d) => [d.name, d.default_day_rate])), castings });
      })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [project.id]);

  const capacity = (project.settings as ProjectSettings | null)?.dayLengthEighths ?? DEFAULT_DAY_CAPACITY_EIGHTHS;
  const placeOf = useMemo(() => placeResolver(places.rows), [places.rows]);
  const board = useMemo(() => buildBoard(scenes.rows, capacity, castOf, placeOf), [scenes.rows, capacity, castOf, placeOf]);
  const dood = useMemo(() => dayOutOfDays(board), [board]);
  const shootDays = board.filter((d) => d.scenes.length).length;
  const nameOf = useMemo(() => new Map(crew.map((c) => [c.user_id, c.username])), [crew]);
  const people = useCharacters(project.id);
  const nameById = useMemo(() => nameMapOf(people.rows), [people.rows]);

  const plan = useMemo(() => (data ? labourPlan({
    people: data.rates
      .filter((r) => (r.status ?? 'confirmed') === 'confirmed')
      .map((r) => ({ userId: r.user_id, name: nameOf.get(r.user_id) ?? 'Crew member', craft: r.craft, dayRate: r.day_rate })),
    craftDefaults: data.defaults,
    castings: data.castings.map((c) => ({ characterName: castingName(c, nameById), crewUserId: c.crew_user_id })),
    dood,
    shootDays,
  }) : null), [data, dood, shootDays, nameOf, nameById]);

  const saveRate = async (row: LabourRow) => {
    const draft = drafts.get(row.userId);
    if (draft === undefined) return;
    const next = draft.trim() === '' ? null : Number(draft);
    if (next != null && (!Number.isFinite(next) || next < 0)) { toast('A day rate is a number, 0 or more.', 'error'); return; }
    const own = data?.rates.find((r) => r.user_id === row.userId)?.day_rate ?? null;
    if (next === own) return;
    try {
      await setCrewDayRate(project.id, row.userId, next);
      if (!mounted.current) return;
      setData((d) => (d ? { ...d, rates: d.rates.map((r) => (r.user_id === row.userId ? { ...r, day_rate: next } : r)) } : d));
      setDrafts((m) => { const copy = new Map(m); copy.delete(row.userId); return copy; });
    } catch (err) { toast((err as { message?: string })?.message || 'Couldn’t save the day rate.', 'error'); }
  };

  const sync = async () => {
    if (!plan || syncing) return;
    setSyncing(true);
    const origin = undoOrigin();
    try {
      const r = await syncLabourLines(project.id, userId, plan.rows);
      if (r.undo) { const undo = r.undo; pushUndo('Wrote the labour lines to the budget', async () => { await undo(); onChange(); }, origin); }
      toast(r.added + r.updated + r.removed === 0
        ? 'The labour lines already match the schedule.'
        : `Labour lines: ${r.added} added, ${r.updated} updated, ${r.removed} removed.${r.undo ? ' Ctrl/⌘ Z puts the budget back.' : ''}`, 'success');
      onChange();
    } catch (err) { toast((err as { message?: string })?.message || 'Couldn’t write the labour lines.', 'error'); }
    finally { if (mounted.current) setSyncing(false); }
  };

  return (
    <section aria-label="Labour" className={s.stack} style={{ gap: 12 }}>
      <ToolHeader icon={<Users size={16} />} eyebrow="Money" title="Labour · rates × days"
        purpose="What the cast and crew cost: a day rate for each person, against the days they work."
        summary={plan ? <>{money(plan.total)} planned{plan.unratedDays ? ` · ${plan.unratedDays} days with no rate` : ''}</> : undefined} />
      {failed && <p className={s.hint} role="alert">Couldn’t read the crew rates, so no labour is priced here. Reload to try again.</p>}
      {!failed && !plan && <Skeleton label="Loading labour" height={120} radius="md" />}
      {plan && plan.rows.length === 0 && <p className={s.hint}>No confirmed cast or crew yet, so there is no labour to price.</p>}
      {plan && plan.rows.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <caption className="sr-only">Each person: the days they work, their day rate, and what they cost</caption>
          <thead>
            <tr className={s.hint} style={{ textAlign: 'left' }}>
              <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Person</th>
              <th scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>Days</th>
              <th scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>Day rate</th>
              <th scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>Cost</th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((row) => (
              <tr key={row.userId} style={{ borderTop: '1px solid var(--hairline)' }}>
                <td style={{ padding: 6 }}>
                  {row.name}
                  {row.craft && <span className={s.hint} style={{ margin: '0 0 0 6px' }}>{row.craft}</span>}
                </td>
                <td style={{ padding: 6, textAlign: 'right' }} title={row.castDays > 0 ? 'From the day out of days' : row.days > 0 ? 'Every shoot day' : undefined}>
                  {row.days}
                  {row.days > 0 && <div className={s.hint} style={{ margin: 0, fontSize: 11 }}>{row.castDays > 0 ? 'day out of days' : 'every shoot day'}</div>}
                </td>
                <td style={{ padding: 6, textAlign: 'right' }}>
                  {canWrite ? (
                    <Input size="sm" style={{ width: 100, textAlign: 'right' }} type="number" min="0" step="any"
                      aria-label={`${row.name}'s day rate`}
                      placeholder={row.rateSource === 'craft' && row.rate != null ? `craft ${row.rate}` : 'No rate'}
                      value={drafts.get(row.userId) ?? (row.rateSource === 'person' && row.rate != null ? String(row.rate) : '')}
                      onChange={(e) => setDrafts((m) => new Map(m).set(row.userId, e.target.value))}
                      onBlur={() => void saveRate(row)} />
                  ) : row.rate == null ? '—' : money(row.rate)}
                  {row.rateSource === 'craft' && <div className={s.hint} style={{ margin: 0, fontSize: 11 }}>craft default</div>}
                </td>
                <td style={{ padding: 6, textAlign: 'right', fontWeight: 600 }}>
                  {row.amount == null ? <span style={{ color: 'var(--danger)' }}>No rate</span> : money(row.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {plan && plan.unrated.length > 0 && (
        <p className={s.hint} style={{ margin: 0 }}>
          {plan.unrated.map((u) => u.name).join(', ')} work {plan.unratedDays} {plan.unratedDays === 1 ? 'day' : 'days'} with no rate anywhere,
          so {plan.unratedDays === 1 ? 'that day is' : 'those days are'} not in the total. Set a day rate, or a default on their craft.
        </p>
      )}
      {canWrite && plan && plan.rows.length > 0 && (
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button type="button" variant="quiet" size="sm" onClick={() => void sync()} disabled={syncing}>Write labour lines to the budget</Button>
          <span className={s.hint} style={{ margin: 0 }}>One line per priced person, from the schedule. Move the schedule, write again, and the lines follow.</span>
        </div>
      )}
    </section>
  );
}
