'use client';

// Titles: the credit roll, built from the people on the project and anyone else who should be on it, as text a title designer or
// the editor takes. Rows are `project_items` of kind "credit" (lib/os/finish-tools.ts); the titles step of the finishing path reads
// the titles notes on the cut.
import React, { useEffect, useState } from 'react';
import { Copy, Plus, ScrollText, Trash2, Users } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { getProjectTeam } from '@/lib/supabase/crew-management';
import { CREDIT_SECTIONS, type Row, creditRollText, creditSections, proposeCredits } from '@/lib/os/finish-tools';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import type { Fields } from '@/lib/os/kinds';
import { useStudio } from '../StudioContext';
import EmptyState from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { ToolHeader } from '../ToolHeader';
import { useKindItems } from './useKindItems';
import s from '../studio.module.css';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

export function TitlesView() {
  const { project } = useStudio();
  const { toast } = useToast();
  const { rows, status, reload, add, addMany, change, remove } = useKindItems('credit');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [section, setSection] = useState<string>('Crew');
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState<Array<{ name: string; role: string }>>([]);
  useEffect(() => {
    let on = true;
    getProjectTeam(project.id, project.creator_id).then((t) => { if (on) setTeam(t.map((m) => ({ name: m.name, role: m.role }))); }, (e) => console.error('Could not load the people on this project:', e));
    return () => { on = false; };
  }, [project.id, project.creator_id]);

  if (status === 'loading') return <div className={s.stack}><SkeletonList label="Loading the credits" rows={3} height={56} /></div>;
  if (status === 'error') return <div className={s.panel}><p role="alert" className={s.hint}>Could not load the credits. <Button type="button" variant="quiet" size="sm" onClick={() => void reload()}>Try again</Button></p></div>;

  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const offered = proposeCredits(team, rows);
  const roll = creditRollText(rows);

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<ScrollText size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.titles} title="Titles and credits" purpose="The credit roll: who is credited, as what, in which section; copied as text for the title designer or the editor."
        accent={project.accent_color} summary={<>{rows.length} {rows.length === 1 ? 'credit' : 'credits'}</>}
        actions={roll ? <Button type="button" variant="quiet" size="sm" onClick={() => { navigator.clipboard.writeText(roll).then(() => toast('Credit roll copied.', 'success'), () => toast('Could not copy; select the roll below.', 'error')); }}><Copy size={12} /> Copy the roll</Button> : undefined} />
      {offered.length > 0 && (
        <div className={s.panel} style={{ padding: 12 }}>
          <p className={s.hint} style={{ margin: '0 0 8px' }}>{offered.length} {offered.length === 1 ? 'person' : 'people'} on this project {offered.length === 1 ? 'has' : 'have'} no credit yet: {offered.slice(0, 4).map((o) => o.label).join(', ')}{offered.length > 4 ? '…' : ''}</p>
          <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={async () => { setBusy(true); const n = await addMany(offered); if (n > 0) toast(`Added ${n} credit${n === 1 ? '' : 's'} from the crew list.`, 'success'); setBusy(false); }}><Users size={12} /> Add them from the crew list</Button>
        </div>
      )}
      <form className={s.row} style={{ gap: 8, flexWrap: 'wrap' }} onSubmit={async (e) => { e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); if (await add(name.trim(), { role: role.trim(), section })) { setName(''); setRole(''); } setBusy(false); }}>
        <label className={s.srOnly} htmlFor="credit-name">Name</label>
        <Input id="credit-name" size="sm" style={{ flex: '1 1 160px' }} placeholder="Name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <label className={s.srOnly} htmlFor="credit-role">Role</label>
        <Input id="credit-role" size="sm" style={{ flex: '1 1 160px' }} placeholder="Role (Director, Mara…)" value={role} maxLength={120} onChange={(e) => setRole(e.target.value)} />
        <label className={s.srOnly} htmlFor="credit-section">Section</label>
        <Select id="credit-section" size="sm" value={section} onChange={(e) => setSection(e.target.value)}>{CREDIT_SECTIONS.map((c) => <option key={c}>{c}</option>)}</Select>
        <Button type="submit" variant="primary" size="sm" disabled={!name.trim() || busy}><Plus size={12} /> Add credit</Button>
      </form>
      {status === 'ready' && rows.length === 0 && <EmptyState icon={null} title="No credits yet" subtitle="Add the cast and the crew, in the order they should roll." />}
      {creditSections(rows as unknown as Row[]).map(({ section: sec, credits: group }) => (
        <section key={sec} aria-label={sec}>
          <h4 className={s.label} style={{ margin: '0 0 6px' }}>{sec}</h4>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(group as unknown as typeof rows).map((r) => (
              <li key={r.id} className={s.panel} style={{ padding: 8 }}>
                <div className={s.row} style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Input size="sm" aria-label={`Name of ${r.label}`} style={{ flex: '1 1 160px' }} defaultValue={r.label} maxLength={120} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== r.label) void change(r, { label: v }); }} />
                  <Input size="sm" aria-label={`Role of ${r.label}`} style={{ flex: '1 1 160px' }} defaultValue={text(r.fields.role)} maxLength={120} onBlur={(e) => { if (e.target.value !== text(r.fields.role)) void change(r, { fields: { ...r.fields, role: e.target.value.trim() } as Fields }); }} />
                  <Select size="sm" aria-label={`Section of ${r.label}`} value={sec} onChange={(e) => void change(r, { fields: { ...r.fields, section: e.target.value } as Fields })}>{CREDIT_SECTIONS.map((c) => <option key={c}>{c}</option>)}</Select>
                  <Button type="button" variant="quiet" size="sm" aria-label={`Remove ${r.label}`} onClick={() => void remove(r, 'credit')}><Trash2 size={12} /></Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {roll && <pre className={s.panel} style={{ padding: 12, whiteSpace: 'pre-wrap', fontSize: 12 }} aria-label="The credit roll as text">{roll}</pre>}
    </div>
  );
}
