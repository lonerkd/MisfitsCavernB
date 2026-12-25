'use client';

import React, { useState } from 'react';
import { Palette, Plus } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { CharacterLinkField, LinkField, NotInSceneNote, SceneLinkField, useLinkTargets, useRecordTargets } from './RecordLinks';
import { linkedName } from '@/lib/studio/record-links';
import { characterName, sceneChip } from '@/lib/studio/record-links';
import { ToolHeader } from '../ToolHeader';
import { DEPARTMENT_CATEGORIES, FromTheBreakdown } from './BreakdownByScene';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import EmptyState from '@/components/ui/EmptyState';
import { RecordInlineEdit, RecordRowActions } from './RecordInlineEdit';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type MakeupEntry = { id: string; scene_ids?: string[]; character_id?: string | null; character: string; scene: string; look: string; artist: string; person_id?: string | null; notes: string; photo: string };

export function MakeupView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('makeup');
  const [editing, setEditing] = useState<string | null>(null);
  const t = useRecordTargets();
  const links = useLinkTargets();
  const [draft, setDraft] = useState<Omit<MakeupEntry, 'id'>>({
    character: '',
    scene: '',
    look: '',
    artist: '',
    notes: '',
    photo: '',
  });

  const add = async () => {
    if (!draft.character.trim()) return;
    if (!(await save([...items, { ...draft, id: `mk-${Date.now()}` }]))) return;
    setDraft({ character: '', scene: '', look: '', artist: '', notes: '', photo: '' });
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Palette size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.makeup} title="Makeup / hair" purpose="Makeup and hair looks by character and scene." summary={<>{items.length} looks</>} />

      <FromTheBreakdown keys={DEPARTMENT_CATEGORIES.makeup} what="Hair and makeup" />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <CharacterLinkField characters={t.characters} id={draft.character_id} text={draft.character} onChange={(n) => setDraft({ ...draft, character: n.text, character_id: n.id })} />
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Look</span>
            <Input size="sm" value={draft.look} onChange={(e) => setDraft({ ...draft, look: e.target.value })} placeholder="Natural, no lipstick" />
          </label>
          <LinkField label="Artist" options={links.people} id={draft.person_id} text={draft.artist} placeholder="Name" otherLabel="Someone not on the crew…" flex="1 1 160px"
            onChange={(n) => setDraft({ ...draft, person_id: n.id, artist: n.text })} />
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Photo (URL)</span>
            <Input size="sm" value={draft.photo} onChange={(e) => setDraft({ ...draft, photo: e.target.value })} placeholder="image link" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.character.trim()}>
            <Plus size={12} /> Add
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shown.map((m) => (
          <li key={m.id} className={s.panel} style={{ padding: 12 }}>
            {editing === m.id ? (
              <RecordInlineEdit record={m} required="character" fields={[{ key: 'character', label: 'Character' }, { key: 'scene', label: 'Scene' }, { key: 'look', label: 'Look' }, { key: 'artist', label: 'Artist' }, { key: 'photo', label: 'Photo link' }, { key: 'notes', label: 'Notes', long: true }]} onCancel={() => setEditing(null)}
                onSave={(next) => save(items.map((x) => (x.id === next.id ? next : x)))} />
            ) : (<>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{characterName(m, t.characterById)}</span>
              {sceneChip(m, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(m, t.sceneById)}</span>}
              {m.look && <span className={s.hint}>{m.look}</span>}
              {linkedName(m.person_id, m.artist, links.personById) && <span className={s.hint}>{linkedName(m.person_id, m.artist, links.personById)}</span>}
              {canWrite && (
              <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
                <RecordRowActions onEdit={() => setEditing(m.id)} onDelete={() => remove(m.id)} />
              </span>
              )}
            </div>
            <NotInSceneNote record={m} t={t} />
            {m.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{m.notes}</p>}
            {m.photo && (m.photo.startsWith('http://') || m.photo.startsWith('https://')) && <p className={s.hint} style={{ marginTop: 4, fontSize: 11 }}><a href={m.photo} target="_blank" rel="noreferrer">{m.photo}</a></p>}
          </>)}
          </li>
        ))}
      </ul>
      {items.length === 0 && <EmptyState icon={null} title="No looks logged yet" subtitle="Log each character's look so makeup and hair can match it from scene to scene." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
