'use client';

import React, { useMemo, useState } from 'react';
import { Sparkles, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, SceneLinkField, useLinkTargets, useRecordTargets } from './RecordLinks';
import { linkedName, sceneChip } from '@/lib/studio/record-links';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useStudio } from '../StudioContext';
import EmptyState from '@/components/ui/EmptyState';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type VfxEntry = { id: string; vendor_id?: string | null; scene_ids?: string[]; character_id?: string | null; shot: string; scene: string; vendor: string; plateReq: string; status: 'identified' | 'shot' | 'delivered' | 'approved' };

const STATUSES: VfxEntry['status'][] = ['identified', 'shot', 'delivered', 'approved'];

export function VfxView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('vfxShots');
  const t = useRecordTargets();
  const { project } = useStudio();
  // Vendors are budget rows: someone who reads the budget picks one; anyone else types the name (a label, no link).
  const links = useLinkTargets({ money: useMyCapabilities(project.id).can('budget.read') });
  const [draft, setDraft] = useState<Omit<VfxEntry, 'id'>>({
    shot: '',
    scene: '',
    vendor: '',
    plateReq: '',
    status: 'identified',
  });
  const [filter, setFilter] = useState<'all' | VfxEntry['status']>('all');

  const filtered = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.shot.trim()) return;
    if (!(await save([...items, { ...draft, id: `vfx-${Date.now()}` }]))) return;
    setDraft({ shot: '', scene: '', vendor: '', vendor_id: null, plateReq: '', status: 'identified' });
  };

  const updateStatus = async (id: string, status: VfxEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Sparkles size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.vfx} title="VFX shots" purpose="Visual-effects shots, their vendors and status." summary={<>{items.length} shots · {items.filter((i) => i.status === 'approved').length} approved</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Shot</span>
            <Input size="sm" value={draft.shot} onChange={(e) => setDraft({ ...draft, shot: e.target.value })} placeholder="VFX-001" />
          </label>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <LinkField label="Vendor" options={links.vendors} id={draft.vendor_id} text={draft.vendor} placeholder="Vendor name" otherLabel="A vendor not in the budget yet…"
            onChange={(n) => setDraft({ ...draft, vendor_id: n.id, vendor: n.text })} />
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Plate requirements</span>
            <Input size="sm" value={draft.plateReq} onChange={(e) => setDraft({ ...draft, plateReq: e.target.value })} placeholder="HDRI, lidar, clean plate" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.shot.trim()}>
            <Plus size={12} /> Add
          </Button>
        </div>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((v) => (
          <li key={v.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>{v.shot}</span>
              {sceneChip(v, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(v, t.sceneById)}</span>}
              {linkedName(v.vendor_id, v.vendor, links.vendorById) && <span className={s.hint}>{linkedName(v.vendor_id, v.vendor, links.vendorById)}</span>}
              {v.plateReq && <span className={s.hint} style={{ fontSize: 11 }}>{v.plateReq}</span>}
              <SteppedDisc compact label={`Status of ${v.shot}`} value={v.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(v.id, st)} />
              {canWrite && (
              <Button variant="quiet" size="sm" onClick={() => remove(v.id)} title="Delete">
                <Trash2 size={12} />
              </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {items.length === 0 && <EmptyState icon={null} title="No VFX shots yet" subtitle="List each VFX shot with its vendor and status." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
