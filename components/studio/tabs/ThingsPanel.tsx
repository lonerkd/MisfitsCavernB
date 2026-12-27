'use client';

// The project's own kinds of thing (Project OS slice 5): a podcast's episodes and guests, a documentary's interviews, anyone's
// ideas, and any kind the owner adds. Each is a card with links like a scene (`openCard`); this lists them and adds one. Editing is on
// the card (`ItemEditor`). Rules: `lib/os/kinds.ts`; rows: `lib/film/items.ts` (`project_items`).

import React, { useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { addItem, addProposals, useItems, type ProjectItem } from '@/lib/film/items';
import { useCharacters, useSceneCharacters } from '@/lib/studio';
import { intakeKind, proposeFromScript } from '@/lib/os/intake';
import { toPacks } from '@/lib/os/packs';
import { formatKindsOf } from '@/lib/formats/core';
import { useFormats } from '@/lib/formats/formats';
import { FREE_KINDS, kindDefOf, kindsFor, slugOfKind, toCustomKinds, unitCoverage, withField, withoutField, type FieldType, type KindDef } from '@/lib/os/kinds';
import { patchProjectSettings } from '@/lib/supabase/progress';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';

export function ThingsPanel() {
  const { project, isOwner, openCard, scenes } = useStudio();
  const { toast } = useToast();
  // The database column is `project_type`; `type` is the older name some callers still set.
  const format = project.project_type ?? project.type;
  const items = useItems(project.id);
  const characters = useCharacters(intakeKind(format) ? project.id : null);
  const sceneCharacters = useSceneCharacters(intakeKind(format) ? project.id : null);
  const [reading, setReading] = useState(false);
  const [custom, setCustom] = useState<unknown>(project.settings?.kinds);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [newKind, setNewKind] = useState('');
  const { formats } = useFormats();
  const kinds = useMemo(() => kindsFor(format, custom, toPacks(project.settings?.packs, format), formatKindsOf(formats)), [format, project.settings?.packs, custom, formats]);
  const byKind = useMemo(() => {
    const m = new Map<string, ProjectItem[]>();
    for (const i of items.rows) m.set(i.kind, [...(m.get(i.kind) ?? []), i]);
    return m;
  }, [items.rows]);
  // Kinds that have items but no definition now (the owner took the kind away) still show, so nothing is hidden.
  const shown: KindDef[] = [...kinds, ...[...byKind.keys()].filter((k) => !kinds.some((d) => d.kind === k)).map((k) => kindDefOf(kinds, k))];

  // What the script already says about the project's people (a podcast's speakers, a documentary's subjects), offered, not made.
  const proposals = proposeFromScript({
    format, characters: characters.rows, sceneCharacters: sceneCharacters.rows,
    sceneIds: scenes.rows.map((r) => r.id), items: items.rows,
  });
  const kindName = kinds.find((k) => k.kind === intakeKind(format));

  if (!isOwner && items.rows.length === 0 && kinds.every((k) => FREE_KINDS.has(k.kind))) return null;
  if (items.status === 'error') return <div className={s.panel}><p role="alert" className={s.hint}>Could not load this project’s things. <button type="button" onClick={() => void items.reload()}>Try again</button></p></div>;

  const add = async (def: KindDef) => {
    const label = (draft[def.kind] ?? '').trim();
    if (!label) return;
    const position = Math.max(-1, ...(byKind.get(def.kind) ?? []).map((i) => i.sort_order)) + 1;
    const res = await addItem(project.id, def.kind, label, {}, position);
    if ('error' in res) { toast(`Could not add it: ${res.error}`, 'error'); return; }
    items.upsertLocal(res.item);
    setDraft((d) => ({ ...d, [def.kind]: '' }));
  };

  const takeProposals = async () => {
    setReading(true);
    const res = await addProposals(project.id, proposals, Math.max(-1, ...items.rows.map((i) => i.sort_order)) + 1);
    setReading(false);
    if ('error' in res) { toast(res.error, 'error'); void items.reload(); return; }
    res.items.forEach((i) => items.upsertLocal(i));
    toast(`Added ${res.items.length} from your script.`, 'success');
  };

  const saveOwnKinds = async (next: KindDef[]): Promise<boolean> => {
    try {
      await patchProjectSettings(project.id, { kinds: next });
      setCustom(next);
      return true;
    } catch (e) {
      toast(`Could not save it: ${e instanceof Error ? e.message : 'try again'}`, 'error');
      return false;
    }
  };
  const declareField = async (kind: string, field: { name: string; type: FieldType; options?: string[] }): Promise<boolean> => {
    const r = withField(toCustomKinds(custom), kind, field);
    if ('error' in r) { toast(r.error, 'error'); return false; }
    return saveOwnKinds(r.kinds);
  };
  const dropField = (kind: string, key: string) => saveOwnKinds(withoutField(toCustomKinds(custom), kind, key));
  const ownKinds = new Set(toCustomKinds(custom).map((k) => k.kind));

  const addKind = async () => {
    const name = newKind.trim();
    const slug = slugOfKind(name);
    if (!slug) { toast('Name the kind with letters or numbers, and not as something the suite already has (a scene, a note…).', 'error'); return; }
    if (kinds.some((k) => k.kind === slug)) { toast('This project already has that kind.', 'error'); return; }
    const own = toCustomKinds(custom);
    const next = [...own, { kind: slug, label: name.slice(0, 40), plural: `${name.slice(0, 39)}s`, fields: [] }];
    try {
      await patchProjectSettings(project.id, { kinds: next });
      setCustom(next);
      setNewKind('');
    } catch (e) {
      toast(`Could not save it: ${e instanceof Error ? e.message : 'try again'}`, 'error');
    }
  };

  return (
    <div className={s.panel} aria-label="Things">
      <div className={s.panelTitle}><Layers size={14} /> Things</div>
      <p className={s.hint} style={{ marginTop: 0 }}>Everything this project keeps besides its scenes and characters. Each one is a card you can attach to anything.</p>
      {proposals.length > 0 && kindName && (
        <div role="status" className={s.row} style={{ gap: 10, flexWrap: 'wrap', margin: '0 0 12px', padding: 10, border: '1px dashed var(--border-2)', borderRadius: 8 }}>
          <span style={{ flex: 1, minWidth: 200 }}>
            Your script names {proposals.length} {proposals.length === 1 ? 'person' : 'people'} not in your {kindName.plural.toLowerCase()} yet: {proposals.slice(0, 4).map((p) => (p.fields.subject as string | undefined) ?? p.label).join(', ')}{proposals.length > 4 ? '…' : ''}.
          </span>
          <button type="button" className={s.btnGhost} disabled={reading} onClick={() => void takeProposals()}>{reading ? 'Adding…' : `Add as ${kindName.plural.toLowerCase()}`}</button>
        </div>
      )}
      <div className={s.stack} style={{ gap: 16 }}>
        {shown.map((def) => {
          const list = byKind.get(def.kind) ?? [];
          const cover = unitCoverage(def, list);
          const asked = cover.fields.filter((f) => f.answered < f.total);
          return (
            <section key={def.kind} aria-label={def.plural}>
              <div style={{ fontSize: 12, color: 'var(--fg-muted)', fontWeight: 600, marginBottom: 6 }}>{def.plural}{list.length ? ` · ${list.length}` : ''}</div>
              {asked.length > 0 && (
                <p data-testid={`unit-coverage-${def.kind}`} className={s.hint} style={{ margin: '0 0 6px' }}>
                  Still to answer for your {def.plural.toLowerCase()}: {asked.map((f) => `${f.label} ${f.answered} of ${f.total}`).join(' · ')}
                </p>
              )}
              {list.length > 0 && (
                <ul style={{ listStyle: 'none', margin: '0 0 6px', padding: 0, display: 'grid', gap: 4 }}>
                  {list.map((i) => (
                    <li key={i.id}>
                      <button type="button" className={s.btnGhost} style={{ width: '100%', textAlign: 'left' }} onClick={() => openCard(i.id)}><span>{i.label}</span>{cover.missing[i.id]?.length ? <span className={s.hint} style={{ marginLeft: 8 }}>needs {cover.missing[i.id].slice(0, 2).join(', ')}{cover.missing[i.id].length > 2 ? '…' : ''}</span> : null}</button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={(e) => { e.preventDefault(); void add(def); }} style={{ display: 'flex', gap: 6 }}>
                <input
                  aria-label={`Add ${def.label.toLowerCase()}`}
                  placeholder={`Add ${/^[aeiou]/i.test(def.label) ? 'an' : 'a'} ${def.label.toLowerCase()}`}
                  value={draft[def.kind] ?? ''}
                  maxLength={200}
                  onChange={(e) => setDraft((d) => ({ ...d, [def.kind]: e.target.value }))}
                  style={{ flex: 1, background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: 8, color: 'var(--fg-strong)' }}
                />
                <button type="submit" className={s.btnGhost}>Add</button>
              </form>
              {isOwner && ownKinds.has(def.kind) && <KindFields def={def} onAdd={(f) => declareField(def.kind, f)} onDrop={(key) => dropField(def.kind, key)} />}
            </section>
          );
        })}
        {isOwner && (
          <form onSubmit={(e) => { e.preventDefault(); void addKind(); }} style={{ display: 'flex', gap: 6 }}>
            <input aria-label="A kind of your own" placeholder="A kind of your own (a level, a recipe, a client…)" value={newKind} maxLength={40} onChange={(e) => setNewKind(e.target.value)}
              style={{ flex: 1, background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: 8, color: 'var(--fg-strong)' }} />
            <button type="submit" className={s.btnGhost}>Add kind</button>
          </form>
        )}
      </div>
    </div>
  );
}

const FIELD_TYPES: Array<[FieldType, string]> = [['text', 'Short text'], ['longtext', 'Long text'], ['number', 'Number'], ['date', 'Date'], ['select', 'Pick one'], ['check', 'Yes / no']];

/** The owner declares the fields a kind of their own has (the card then types and checks them); anyone may still add free ones on an item. */
function KindFields({ def, onAdd, onDrop }: { def: KindDef; onAdd: (f: { name: string; type: FieldType; options?: string[] }) => Promise<boolean>; onDrop: (key: string) => Promise<boolean> }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<FieldType>('text');
  const [options, setOptions] = useState('');
  const box: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: 6, color: 'var(--fg-strong)' };
  return (
    <details style={{ marginTop: 6 }}>
      <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--fg-muted)' }}>Fields of {def.plural.toLowerCase()}{def.fields.length ? ` · ${def.fields.length}` : ''}</summary>
      <ul style={{ listStyle: 'none', margin: '6px 0', padding: 0, display: 'grid', gap: 4, fontSize: 13 }}>
        {def.fields.map((f) => (
          <li key={f.key} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ flex: 1 }}>{f.label} <span style={{ color: 'var(--fg-muted)' }}>({FIELD_TYPES.find(([t]) => t === f.type)?.[1].toLowerCase()}{f.options ? `: ${f.options.join(', ')}` : ''})</span></span>
            <button type="button" aria-label={`Remove the ${f.label} field`} className={s.btnGhost} onClick={() => void onDrop(f.key)}>×</button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onAdd({ name, type, options: type === 'select' ? options.split(',').map((o) => o.trim()).filter(Boolean) : undefined }).then((ok) => { if (ok) { setName(''); setOptions(''); } });
        }}
        style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
      >
        <input aria-label={`New field for ${def.plural.toLowerCase()}`} placeholder="Field name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} style={{ ...box, flex: 1, minWidth: 120 }} />
        <select aria-label="Field type" value={type} onChange={(e) => setType(e.target.value as FieldType)} style={box}>{FIELD_TYPES.map(([t, label]) => <option key={t} value={t}>{label}</option>)}</select>
        {type === 'select' && <input aria-label="Options, separated by commas" placeholder="Options, separated by commas" value={options} onChange={(e) => setOptions(e.target.value)} style={{ ...box, flex: 1, minWidth: 140 }} />}
        <button type="submit" className={s.btnGhost}>Add field</button>
      </form>
    </details>
  );
}
