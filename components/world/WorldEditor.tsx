'use client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import s from './worldEditor.module.css';
import React, { useEffect, useRef, useState } from 'react';
import { emptyWorld, addLocation, worldSummary, type World, type WorldLocation, type WorldLore, type WorldRule, type WorldTimelineEvent } from '@/lib/world/world';
import { getWorld, saveWorld } from '@/lib/supabase/world';
import { readProjectSettings, patchProjectSettings } from '@/lib/supabase/progress';
import { WORLD_BASICS, readBasics, withBasic, type WorldBasics, type WorldBasicKey } from '@/lib/world/basics';
import { Textarea } from '@/components/ui/Textarea';
import { PrintButton } from '@/components/ui/PrintButton';
import { worldNotesDoc } from '@/lib/world/print';
import { useToast } from '@/components/ui/Toast';
import { SkeletonList } from '@/components/ui/Skeleton';

const MAP_W = 720;
const MAP_H = 360;
const project = (lat: number, lng: number) => ({
  x: ((lng + 180) / 360) * MAP_W,
  y: ((90 - lat) / 180) * MAP_H,
});

/**
 * The world (places on a map, lore, rules, a timeline), saved on its own 800 ms after a change.
 * Only the project's creator may write a world (migration 20261110000200), so everyone else reads it.
 * A failed load never autosaves (that would write an empty world over the real one), and a refused save says so.
 */
export function WorldEditor({ projectId, projectTitle, accent = null, logo = null, canEdit = true, header }: {
  projectId: string; projectTitle?: string; accent?: string | null; logo?: string | null; canEdit?: boolean;
  /** The surface's own header (the Studio's ToolHeader), given the world's counts and its print button. Without one the print button sits in the row. */
  header?: (parts: { summary: string | null; print: React.ReactNode }) => React.ReactNode;
}) {
  const [world, setWorld] = useState<World>(() => emptyWorld(projectId));
  const [name, setName] = useState('');
  const [loreTitle, setLoreTitle] = useState('');
  const [rule, setRule] = useState('');
  const [when, setWhen] = useState('');
  const [what, setWhat] = useState('');
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadTry, setLoadTry] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveTry, setSaveTry] = useState(0);
  const [basics, setBasics] = useState<WorldBasics>({});
  const savedBasics = useRef<WorldBasics>({});
  const { toast } = useToast();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // What the database holds, as JSON: only a world that differs from it is saved (opening the tab writes nothing).
  const stored = useRef<string | null>(null);
  // One toast per run of failures, not one per keystroke; the inline line stays until a save lands.
  const failing = useRef(false);

  useEffect(() => {
    let active = true;
    getWorld(projectId).then((w) => {
      if (!active) return;
      const next = w ?? emptyWorld(projectId);
      stored.current = JSON.stringify(next);
      setWorld(next);
      setLoad('ready');
    }, (e) => {
      if (!active) return;
      setLoadError((e as { message?: string } | null)?.message || 'The world could not be loaded.');
      setLoad('error');
    });
    return () => { active = false; };
  }, [projectId, loadTry]);

  // The plain-text basics live on the project's settings (owner-only write, like the world).
  useEffect(() => {
    let active = true;
    readProjectSettings(projectId).then((st) => {
      if (!active) return;
      const b = readBasics(st);
      savedBasics.current = b;
      setBasics(b);
    }, () => { /* the basics stay empty; the rest of the world still works */ });
    return () => { active = false; };
  }, [projectId]);

  const saveBasic = (key: WorldBasicKey) => {
    if ((basics[key] ?? '') === (savedBasics.current[key] ?? '')) return;
    const next = basics;
    patchProjectSettings(projectId, { worldBasics: next }).then(() => { savedBasics.current = next; }, (e) => {
      toast(`The basics weren’t saved: ${(e as { message?: string } | null)?.message || 'try again'}`, 'error');
    });
  };

  useEffect(() => {
    if (load !== 'ready' || !canEdit) return;
    const json = JSON.stringify(world);
    if (json === stored.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveWorld(world).then(() => {
        stored.current = json;
        failing.current = false;
        setSaveError(null);
      }, (e) => {
        const message = (e as { message?: string } | null)?.message || 'The world could not be saved.';
        if (!failing.current) toast(`The world wasn’t saved: ${message}`, 'error');
        failing.current = true;
        setSaveError(message);
      });
    }, 800);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [world, load, canEdit, saveTry, toast]);

  // The header stands while the world loads or fails, so the tool never opens headless; counts come once it is read.
  if (load === 'loading') return <>{header?.({ summary: null, print: null })}<SkeletonList label="Loading the world" rows={3} height={40} /></>;
  if (load === 'error') {
    return (
      <>{header?.({ summary: 'Not loaded', print: null })}
      <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13, color: 'var(--warn)', margin: 0 }}>
        The world didn’t load, so it can’t be edited yet. Nothing was changed. {loadError}
        <Button variant="quiet" size="sm" onClick={() => { setLoad('loading'); setLoadTry((n) => n + 1); }}>Try again</Button>
      </p></>
    );
  }

  const located = world.locations.filter((l) => typeof l.lat === 'number' && typeof l.lng === 'number');
  const patch = (id: string, p: Partial<WorldLocation>) => setWorld((w) => ({ ...w, locations: w.locations.map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const print = <PrintButton label="the world notes" build={() => worldNotesDoc({ world, basics, project: projectTitle, accent, logo, generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) })} />;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
      {header?.({ summary: worldSummary(world), print })}
      {(!header || !canEdit || saveError) && <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {!canEdit && <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Only the project owner can change the world. You can read and print it.</span>}
        {saveError && (
          <span role="alert" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--warn)' }}>
            Not saved: {saveError}
            <Button variant="quiet" size="sm" onClick={() => setSaveTry((n) => n + 1)}>Try again</Button>
          </span>
        )}
        {!header && <span style={{ marginLeft: 'auto' }}>{print}</span>}
      </div>}
      <fieldset disabled={!canEdit} aria-label="World" style={{ border: 'none', margin: 0, padding: 0, minWidth: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
      <section aria-label="The basics" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
        {WORLD_BASICS.map((b) => (
          <Textarea key={b.key} label={b.label} rows={2} maxLength={1000} value={basics[b.key] ?? ''} placeholder={b.hint}
            onChange={(e) => setBasics((cur) => withBasic(cur, b.key, e.target.value))} onBlur={() => saveBasic(b.key)} />
        ))}
      </section>
      <div style={{ display: 'flex', gap: 8 }}>
        <Input className={`${s.field} ${s.place}`} style={{ flex: 1, minWidth: 0 }} value={name} onChange={(e) => setName(e.target.value)} placeholder="Location name" />
        <Button type="button" onClick={() => { if (!name.trim()) return; setWorld((w) => addLocation(w, { id: crypto.randomUUID(), name: name.trim(), description: '', mood: '' })); setName(''); }} variant="primary" size="sm">Add</Button>
      </div>

      <div style={{ background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden' }}>
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={{ display: 'block', width: '100%', height: 'auto' }} role="img" aria-label="World map">
          <rect width={MAP_W} height={MAP_H} fill="rgba(var(--ink-rgb), 0.04)" />
          {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={(i + 1) * MAP_W / 12} y1={0} x2={(i + 1) * MAP_W / 12} y2={MAP_H} stroke="rgba(var(--ink-rgb), 0.08)" />)}
          {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1={0} y1={(i + 1) * MAP_H / 6} x2={MAP_W} y2={(i + 1) * MAP_H / 6} stroke="rgba(var(--ink-rgb), 0.08)" />)}
          {located.map((l) => {
            const { x, y } = project(l.lat!, l.lng!);
            return (
              <g key={l.id}>
                <circle cx={x} cy={y} r={5} fill="var(--accent)" stroke="var(--fg)" strokeWidth={1} />
                <text x={x + 8} y={y + 4} fontSize={11} fill="var(--fg)">{l.name}</text>
              </g>
            );
          })}
        </svg>
        {located.length === 0 && <p style={{ margin: 0, padding: 12, fontSize: 12, color: 'var(--fg-muted)' }}>Add coordinates to a location to see it on the map.</p>}
      </div>

      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
        {world.locations.map((l: WorldLocation) => (
          <li key={l.id} style={{ background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 8, padding: 8, display: 'grid', gap: 6, gridTemplateColumns: '1fr auto auto' }}>
            <span>{l.name}</span>
            <Input className={s.field} style={{ width: 90 }} type="number" value={l.lat ?? ''} onChange={(e) => patch(l.id, { lat: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="lat" aria-label={`${l.name} latitude`} />
            <Input className={s.field} style={{ width: 90 }} type="number" value={l.lng ?? ''} onChange={(e) => patch(l.id, { lng: e.target.value === '' ? undefined : Number(e.target.value) })} placeholder="lng" aria-label={`${l.name} longitude`} />
          </li>
        ))}
      </ul>

      <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
        <h3 style={{ margin: 0, fontSize: 12, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)' }}>Lore</h3>
        {world.lore.map((l: WorldLore) => (
          <div key={l.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <strong style={{ fontSize: 12 }}>{l.title}</strong>
            <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{l.body}</span>
            <Button type="button" onClick={() => setWorld((w) => ({ ...w, lore: w.lore.filter((x) => x.id !== l.id) }))} variant="ghost" size="sm" style={{ marginLeft: 'auto' }}>×</Button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6 }}>
          <Input className={s.field} style={{ flex: 1, minWidth: 0 }} value={loreTitle} onChange={(e) => setLoreTitle(e.target.value)} placeholder="Title" aria-label="Lore title" />
          <Button type="button" onClick={() => { if (!loreTitle.trim()) return; setWorld((w) => ({ ...w, lore: [...w.lore, { id: crypto.randomUUID(), title: loreTitle.trim(), body: '' }] })); setLoreTitle(''); }} variant="primary" size="sm">Add</Button>
        </div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
        <h3 style={{ margin: 0, fontSize: 12, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)' }}>Rules</h3>
        {world.rules.map((r: WorldRule) => (
          <div key={r.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 12 }}>{r.rule}</span>
            <Button type="button" onClick={() => setWorld((w) => ({ ...w, rules: w.rules.filter((x) => x.id !== r.id) }))} variant="ghost" size="sm" style={{ marginLeft: 'auto' }}>×</Button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6 }}>
          <Input className={s.field} style={{ flex: 1, minWidth: 0 }} value={rule} onChange={(e) => setRule(e.target.value)} placeholder="A rule of this world" aria-label="Rule" />
          <Button type="button" onClick={() => { if (!rule.trim()) return; setWorld((w) => ({ ...w, rules: [...w.rules, { id: crypto.randomUUID(), rule: rule.trim() }] })); setRule(''); }} variant="primary" size="sm">Add</Button>
        </div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
        <h3 style={{ margin: 0, fontSize: 12, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)' }}>Timeline</h3>
        {world.timeline.map((t: WorldTimelineEvent) => (
          <div key={t.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 12 }}><strong>{t.when}</strong>: {t.what}</span>
            <Button type="button" onClick={() => setWorld((w) => ({ ...w, timeline: w.timeline.filter((x) => x.id !== t.id) }))} variant="ghost" size="sm" style={{ marginLeft: 'auto' }}>×</Button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6 }}>
          <Input className={s.field} style={{ flex: '1 1 10px', minWidth: 0 }} value={when} onChange={(e) => setWhen(e.target.value)} placeholder="When" aria-label="When" />
          <Input className={s.field} style={{ flex: '2 1 10px', minWidth: 0 }} value={what} onChange={(e) => setWhat(e.target.value)} placeholder="What" aria-label="What" />
          <Button type="button" onClick={() => { if (!what.trim()) return; setWorld((w) => ({ ...w, timeline: [...w.timeline, { id: crypto.randomUUID(), when: when.trim(), what: what.trim() }] })); setWhen(''); setWhat(''); }} variant="primary" size="sm">Add</Button>
        </div>
      </section>
      </div>
      </fieldset>
    </div>
  );
}
