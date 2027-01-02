'use client';

import { undoableDelete } from '@/lib/os/undo-rows';
import React, { useEffect, useMemo, useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { useConfirm } from '@/components/ui/Confirm';
import { useProject } from '@/lib/os';
import { addCampaign, deleteCampaign, listUsedPlatforms, updateCampaign } from '@/lib/supabase/campaigns';
import { logActivity } from '@/lib/supabase/activity';
import { useStudio } from '../StudioContext';
import { cx } from '../ui';
import { TabHeader } from '../TabHeader';
import { useRecordFind } from '../toolFind';
import { useProgressContext } from '@/components/progress/LockedTool';
import { promoAssets } from '@/lib/os/lifecycle';
import s from '../studio.module.css';
import { PlainButton } from '@/components/ui/PlainButton';

const STAGES = [
  { id: 'drafting', label: 'Drafting' },
  { id: 'live', label: 'Live' },
  { id: 'wrapped', label: 'Wrapped' },
] as const;
type Stage = (typeof STAGES)[number]['id'];

/** Platforms the team has used on any campaign they can see, most used first (no preset list). */
function useUsedPlatforms(current: string[]) {
  const [used, setUsed] = useState<string[]>([]);
  useEffect(() => {
    let on = true;
    // Suggestions only: without them the platform field is still free text.
    listUsedPlatforms().then((p) => { if (on) setUsed(p); }, () => {});
    return () => { on = false; };
  }, []);
  return useMemo(() => {
    const count = new Map<string, { name: string; n: number }>();
    for (const p of [...used, ...current]) {
      const name = p.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const c = count.get(key) ?? { name, n: 0 };
      c.n += 1;
      count.set(key, c);
    }
    return [...count.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((c) => c.name);
  }, [used, current]);
}

/** Release and promotion campaigns — where, for whom, what stage, planned budget and spend. */
export function PromosTab({ subNav }: { subNav?: React.ReactNode } = {}) {
  const { project, userId } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', platform: '', audience: '', budget: '', startDate: '', endDate: '' });
  const campaigns = useMemo(() => project.campaigns ?? [], [project.campaigns]);
  const { shown: shownCampaigns } = useRecordFind(campaigns as unknown as Array<Record<string, unknown>>);
  const platforms = useUsedPlatforms(useMemo(() => campaigns.map((c) => c.platform), [campaigns]));

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    const platform = form.platform.trim();
    if (!title || !platform || busy) return;
    setBusy(true);
    try {
      await addCampaign({
        projectId: project.id,
        userId,
        title,
        platform,
        audience: form.audience.trim() || null,
        budget: Math.max(0, Number(form.budget) || 0),
        startDate: form.startDate || null,
        endDate: form.endDate || null,
      });
      logActivity(`planned the campaign "${title}"`, 'project', project.id);
      await refreshProject(project.id);
      setForm({ title: '', platform: '', audience: '', budget: '', startDate: '', endDate: '' });
      setAdding(false);
    } catch (err) {
      toast((err as { message?: string })?.message || 'Could not add the campaign', 'error');
    } finally {
      setBusy(false);
    }
  };

  const save = async (id: string, patch: { status?: Stage; spend?: number; start_date?: string | null; end_date?: string | null }) => {
    try { await updateCampaign(id, patch); }
    catch (err) { toast((err as { message?: string })?.message || 'Could not save the campaign', 'error'); return; }
    await refreshProject(project.id);
  };

  const remove = async (id: string, title: string) => {
    if (!(await confirm({ title: 'Delete campaign?', message: `“${title}” will be removed for everyone. Ctrl/⌘ Z brings it back.`, confirmLabel: 'Delete', danger: true }))) return;
    try { await undoableDelete({ label: `Deleted the campaign “${title}”`, sources: [{ table: 'campaigns', column: 'id', value: id }], remove: () => deleteCampaign(id), after: () => refreshProject(project.id), redoAfter: () => refreshProject(project.id) }); }
    catch (err) { toast((err as { message?: string })?.message || 'Could not delete the campaign', 'error'); return; }
    await refreshProject(project.id);
  };

  const totalBudget = campaigns.reduce((n, c) => n + Number(c.budget || 0), 0);
  const totalSpend = campaigns.reduce((n, c) => n + Number(c.spend || 0), 0);
  // Where the money goes, per platform.
  const byPlatform = useMemo(() => {
    const m = new Map<string, { budget: number; spend: number; n: number }>();
    for (const c of campaigns) {
      const v = m.get(c.platform) ?? { budget: 0, spend: 0, n: 0 };
      v.budget += Number(c.budget || 0); v.spend += Number(c.spend || 0); v.n += 1;
      m.set(c.platform, v);
    }
    const rows = [...m.entries()];
    rows.sort((a, b) => b[1].budget - a[1].budget || b[1].n - a[1].n);
    return rows;
  }, [campaigns]);
  const maxBudget = Math.max(1, ...byPlatform.map(([, v]) => Math.max(v.budget, v.spend)));

  return (
    <section aria-labelledby="promos-title">
      <TabHeader
        id="promos-title"
        title="Promos"
        tool={{ icon: <Megaphone size={16} />, eyebrow: 'Library' }}
        subtitle={campaigns.length ? `${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}${totalBudget ? ` · $${totalSpend.toLocaleString()} of $${totalBudget.toLocaleString()} spent` : ''}` : undefined}
        actions={<Button variant="quiet" size="sm" aria-expanded={adding} onClick={() => setAdding((a) => !a)} leftIcon={<Plus size={12} aria-hidden />}>New campaign</Button>}
      />
      {subNav}
      <PromoAssets />
      {adding && (
        <form onSubmit={add} className={s.panel} style={{ marginBottom: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
            <Input size="sm" aria-label="Campaign title" autoFocus placeholder="Campaign title" maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Input size="sm" aria-label="Platform" placeholder="Where — a festival, press, a channel…" maxLength={60} list="promo-platforms" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} />
            <datalist id="promo-platforms">{platforms.map((p) => <option key={p} value={p} />)}</datalist>
            <Input size="sm" aria-label="Audience" placeholder="Audience" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
            <Input size="sm" aria-label="Budget in dollars" type="number" min={0} placeholder="Budget $" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
            <label className={s.hint}>Starts <Input size="sm" aria-label="Campaign start date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
            <label className={s.hint}>Ends <Input size="sm" aria-label="Campaign end date" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
            <Button type="submit" variant="primary" size="sm" disabled={busy || !form.title.trim() || !form.platform.trim()}>{busy ? 'Adding…' : 'Add'}</Button>
          </div>
          {platforms.length > 0 && (
            <div className={s.chips} role="group" aria-label="Platforms you’ve used" style={{ marginTop: 10 }}>
              {platforms.slice(0, 10).map((p) => (
                <PlainButton key={p} type="button" className={cx(s.chip, form.platform.trim().toLowerCase() === p.toLowerCase() && s.chipOn)} onClick={() => setForm({ ...form, platform: p })}>{p}</PlainButton>
              ))}
            </div>
          )}
        </form>
      )}

      {byPlatform.length > 1 && totalBudget > 0 && (
        <div className={s.panel} style={{ marginBottom: 14 }} role="group" aria-label="Budget by platform">
          <div className={s.panelTitle}>Where the budget goes</div>
          <div className={s.stack} style={{ gap: 8 }}>
            {byPlatform.map(([name, v]) => (
              <div key={name} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px, 160px) minmax(0, 1fr) auto', gap: 10, alignItems: 'center' }}>
                <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                <div style={{ position: 'relative', height: 8, borderRadius: 4, background: 'rgba(var(--ink-rgb), 0.05)' }} aria-hidden>
                  <div style={{ position: 'absolute', inset: 0, width: `${(v.budget / maxBudget) * 100}%`, borderRadius: 4, background: 'rgba(var(--accent-rgb), 0.35)' }} />
                  <div style={{ position: 'absolute', inset: 0, width: `${(v.spend / maxBudget) * 100}%`, borderRadius: 4, background: v.spend > v.budget ? 'var(--danger)' : 'var(--accent)' }} />
                </div>
                <span className={s.hint} style={{ fontFamily: 'var(--mono)' }}>${v.spend.toLocaleString()} / ${v.budget.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {campaigns.length ? (
        <div className={s.stack} style={{ gap: 10 }}>
          {(shownCampaigns as unknown as typeof campaigns).map((c) => (
            <div key={c.id} className={s.panel} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                <div className={s.cardMeta} style={{ marginBottom: 6 }}>
                  <span className={cx(s.tag, s.tagStudio)}>{c.platform}</span>
                  {c.target_demographic && <span className={s.tag}>{c.target_demographic}</span>}
                </div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{c.title}</div>
                <div className={s.hint} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                  <label>Starts <Input size="sm" key={`${c.id}:start:${c.start_date ?? ''}`} aria-label={`Start date of ${c.title}`} type="date" style={{ width: 150 }} defaultValue={c.start_date ?? ''}
                    onChange={(e) => void save(c.id, { start_date: e.target.value || null })} /></label>
                  <label>Ends <Input size="sm" key={`${c.id}:end:${c.end_date ?? ''}`} aria-label={`End date of ${c.title}`} type="date" style={{ width: 150 }} defaultValue={c.end_date ?? ''}
                    onChange={(e) => void save(c.id, { end_date: e.target.value || null })} /></label>
                </div>
              </div>
              <SteppedDisc compact label={`Stage of ${c.title}`} value={c.status as Stage}
                options={STAGES.map((st) => ({ value: st.id, label: st.label }))}
                onChange={(st) => { if (c.status !== st) void save(c.id, { status: st }); }} />
              <label className={s.hint} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Spent $
                <Input size="sm" key={`${c.id}:${c.spend}`} aria-label={`Spent on ${c.title}`}  type="number" min={0} style={{ width: 96 }} defaultValue={Number(c.spend || 0)}
                  onBlur={(e) => { const v = Math.max(0, Number(e.target.value) || 0); if (v !== Number(c.spend || 0)) void save(c.id, { spend: v }); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
                {!!c.budget && <span>of ${Number(c.budget).toLocaleString()}</span>}
              </label>
              <IconButton size="sm" onClick={() => void remove(c.id, c.title)} label={`Delete ${c.title}`}><Trash2 size={14} aria-hidden /></IconButton>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={<Megaphone size={26} />} title="No campaigns yet" subtitle="Plan festivals, press and social — promotion planning starts while the work is being shaped, not after it is finished." />
      )}
    </section>
  );
}

/** The assets a campaign runs on, off the finishing path (Run D D4). */
function PromoAssets() {
  const signals = useProgressContext()?.signals;
  if (!signals) return null;
  const assets = promoAssets(signals).filter((a) => a.state !== 'not-on-path');
  if (!assets.length) return null;
  return (
    <div className={s.panel} style={{ marginBottom: 12 }} role="group" aria-label="Promo assets">
      <div className={s.panelTitle}>Assets to promote with</div>
      <div className={s.stack} style={{ gap: 6 }}>
        {assets.map((a) => (
          <div key={a.key} className={s.row} style={{ justifyContent: 'space-between' }}>
            <span>{a.state === 'done' ? '✓ ' : ''}{a.label}</span>
            <span className={s.hint}>{a.state === 'done' ? 'done' : 'waiting on the finishing path'}</span>
          </div>
        ))}
      </div>
      <p className={s.hint} style={{ marginTop: 8 }}>These are finishing-path deliverables: a campaign is only as ready as the assets it runs on.</p>
    </div>
  );
}
