'use client';

// The scene and character fields of the role tools. A record links to real scenes and characters of the project (chosen from
// the project's own, so a renumbered scene or a renamed character follows); "Other…" lets a person name a scene that is not
// written yet, which stays a label with no link (shoot notes often come before the script).
import { sceneLabel } from '@/lib/studio/scene-label';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { studio, useProjectScenes, useCharacters, useProjectLocations, useShootDays } from '@/lib/studio';
import { getProjectTeam } from '@/lib/supabase/crew-management';
import { characterName, matchOption, sceneLabelFor, sceneOption, scenesWithoutCharacter, shootDayLabel, type LinkableScene, type LinkOption } from '@/lib/studio/record-links';
import { useStudio } from '../StudioContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import s from '../studio.module.css';

const OTHER = '__other__';

/** The project's scenes and characters, keyed by id, for a view to resolve its records' links. */
export function useRecordTargets() {
  const { project, castOf } = useStudio();
  const scenes = useProjectScenes(project.id);
  const characters = useCharacters(project.id);
  const sceneById = useMemo(() => new Map<string, LinkableScene>(scenes.rows.map((r) => [r.id, r])), [scenes.rows]);
  const characterById = useMemo(() => new Map(characters.rows.map((c) => [c.id, c])), [characters.rows]);
  /** Who is in a scene (upper-case names, from the film graph); empty when nothing says yet. */
  const castFor = useCallback((sceneId: string) => {
    const scene = scenes.rows.find((r) => r.id === sceneId);
    return scene && castOf ? castOf(scene) : [];
  }, [scenes.rows, castOf]);
  // Until the scenes are read the list is not the project's list: a field offering it says so (3.37).
  const scenesLoading = scenes.status === 'loading' && scenes.rows.length === 0;
  // A read that failed with nothing to show is not an empty project.
  const scenesFailed = scenes.status === 'error' && scenes.rows.length === 0;
  return { scenes: scenes.rows, scenesLoading, scenesFailed, reloadScenes: scenes.reload, sceneById, characters: characters.rows, characterById, castFor };
}

type Targets = ReturnType<typeof useRecordTargets>;

/** A look planned for a scene its character is not in: a note under the record (a report, never a change). */
export function NotInSceneNote({ record, t }: { record: { scene_ids?: string[]; character_id?: string | null; character?: string }; t: Targets }) {
  const off = scenesWithoutCharacter(record, t.sceneById, t.characterById, t.castFor);
  if (off.length === 0) return null;
  const who = characterName(record, t.characterById);
  return (
    <p className={s.hint} role="note" style={{ marginTop: 4, color: 'var(--warn)' }}>
      {who} is not in scene{off.length > 1 ? 's' : ''} {off.join(', ')}. Check the look is for the right scene.
    </p>
  );
}

interface SceneFieldProps {
  label?: string;
  scenes: LinkableScene[];
  /** The scenes are still being read: nothing to choose yet (the list used to hold only "Other", which a quick pick took). */
  loading: boolean;
  /** The read failed with nothing to show: the field says so, not that there is nothing to choose. */
  failed: boolean;
  onRetry: () => unknown;
  sceneById: ReadonlyMap<string, LinkableScene>;
  ids: string[];
  text: string;
  onChange: (next: { ids: string[]; text: string }) => void;
  placeholder?: string;
}

export function SceneLinkField({ label = 'Scene', scenes, loading, failed, onRetry, sceneById, ids, text, onChange, placeholder = '12' }: SceneFieldProps) {
  const [other, setOther] = useState(false);
  const free = other || (ids.length === 0 && text.trim() !== '');
  const available = scenes.filter((sc) => !ids.includes(sc.id));
  const link = (next: string[]) => onChange({ ids: next, text: sceneLabelFor(next, sceneById) });

  return (
    <div className={s.field} style={{ flex: '1 1 160px' }}>
      <span className={s.label}>{label}</span>
      {ids.length > 0 && (
        <div className={s.chips} style={{ marginBottom: 4 }}>
          {ids.map((id) => {
            const sc = sceneById.get(id);
            return (
              <span key={id} className={s.tagText}>
                Sc {sc ? sceneLabel(sc) : '?'}
                <Button variant="bare" type="button" className={s.iconBtn} aria-label={`Unlink scene ${sc ? sceneLabel(sc) : ''}`} onClick={() => link(ids.filter((x) => x !== id))} style={{ marginLeft: 4 }}>
                  <X size={12} />
                </Button>
              </span>
            );
          })}
        </div>
      )}
      {/* Above the control, so the row's inputs stay on one line. */}
      {failed && (
        <p className={s.hint} role="alert" style={{ marginBottom: 4 }}>
          Could not load the scenes. <Button type="button" variant="quiet" size="sm" onClick={() => void onRetry()}>Try again</Button>
        </p>
      )}
      {!free && (
        <Select
          size="sm"
          aria-label={`${label}: add a scene`}
          value=""
          disabled={loading}
          onChange={(e) => {
            if (e.target.value === OTHER) { setOther(true); onChange({ ids: [], text: '' }); return; }
            if (e.target.value) link([...ids, e.target.value]);
          }}
        >
          <option value="">{loading ? 'Loading scenes…' : failed ? 'Scenes could not be read' : ids.length ? 'Add another scene…' : 'Choose a scene…'}</option>
          {available.map((sc) => <option key={sc.id} value={sc.id}>{sceneOption(sc)}</option>)}
          {!loading && ids.length === 0 && <option value={OTHER}>Other (not written yet)…</option>}
        </Select>
      )}
      {free && (
        <div className={s.row} style={{ gap: 6 }}>
          <Input size="sm" aria-label={`${label} (typed)`} value={text} onChange={(e) => onChange({ ids: [], text: e.target.value })} placeholder={placeholder} />
          <Button type="button" variant="quiet" size="sm" onClick={() => { setOther(false); onChange({ ids: [], text: '' }); }}>Pick</Button>
        </div>
      )}
    </div>
  );
}

interface CharacterFieldProps {
  characters: Array<{ id: string; name: string }>;
  id: string | null | undefined;
  text: string;
  onChange: (next: { id: string | null; text: string }) => void;
  placeholder?: string;
}

export function CharacterLinkField({ characters, id, text, onChange, placeholder = 'Lead actress' }: CharacterFieldProps) {
  const [other, setOther] = useState(false);
  const free = other || (!id && text.trim() !== '') || characters.length === 0;
  if (free) {
    return (
      <label className={s.field} style={{ flex: '1 1 160px' }}>
        <span className={s.label}>Character</span>
        <div className={s.row} style={{ gap: 6 }}>
          <Input size="sm" value={text} onChange={(e) => onChange({ id: null, text: e.target.value })} placeholder={placeholder} />
          {characters.length > 0 && <Button type="button" variant="quiet" size="sm" onClick={() => { setOther(false); onChange({ id: null, text: '' }); }}>Pick</Button>}
        </div>
      </label>
    );
  }
  return (
    <label className={s.field} style={{ flex: '1 1 160px' }}>
      <span className={s.label}>Character</span>
      <Select
        size="sm"
        value={id ?? ''}
        onChange={(e) => {
          if (e.target.value === OTHER) { setOther(true); onChange({ id: null, text: '' }); return; }
          const c = characters.find((x) => x.id === e.target.value);
          onChange({ id: c?.id ?? null, text: c?.name ?? '' });
        }}
      >
        <option value="">Choose a character…</option>
        {characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        <option value={OTHER}>Other…</option>
      </Select>
    </label>
  );
}

// ── Places, people, shoot days, vendors and budget lines ─────────────────────────────────────────────────────────────────

const byId = (options: LinkOption[]) => new Map(options.map((o) => [o.id, o]));

/**
 * The project's places (Locations), people (the owner and crew), shoot days, and, for someone who reads the budget, its vendors
 * and budget lines: what a record's other fields link to. A list that cannot be read is empty, and its field stays typed text.
 */
export function useLinkTargets({ money = false }: { money?: boolean } = {}) {
  const { project } = useStudio();
  const locations = useProjectLocations(project.id);
  const days = useShootDays(project.id);
  const [people, setPeople] = useState<LinkOption[]>([]);
  const [vendors, setVendors] = useState<LinkOption[]>([]);
  const [budgetLines, setBudgetLines] = useState<LinkOption[]>([]);
  useEffect(() => {
    let live = true;
    getProjectTeam(project.id, project.creator_id).then(
      (team) => { if (live) setPeople(team.map((m) => ({ id: m.id, label: m.name, hint: m.role }))); },
      () => { if (live) setPeople([]); },
    );
    return () => { live = false; };
  }, [project.id, project.creator_id]);
  useEffect(() => {
    if (!money) return;
    let live = true;
    studio.listVendors(project.id).then(
      (rows) => { if (live) setVendors(rows.map((v) => ({ id: v.id, label: v.name, hint: v.category ?? undefined }))); },
      () => { if (live) setVendors([]); },
    );
    studio.listBudgetLines(project.id).then(
      (rows) => { if (live) setBudgetLines(rows.map((b) => ({ id: b.id, label: b.description ? `${b.category} · ${b.description}` : b.category, hint: b.category }))); },
      () => { if (live) setBudgetLines([]); },
    );
    return () => { live = false; };
  }, [project.id, money]);
  const places = useMemo(() => locations.rows.map((l): LinkOption => ({ id: l.id, label: l.name })), [locations.rows]);
  const shootDays = useMemo(() => days.rows.map((d): LinkOption & { shoot_date: string | null } => ({ id: d.id, label: shootDayLabel(d), shoot_date: d.shoot_date })), [days.rows]);
  return useMemo(() => ({
    places, placeById: byId(places),
    people, personById: byId(people),
    shootDays, shootDayById: byId(shootDays),
    vendors, vendorById: byId(vendors),
    budgetLines, budgetLineById: byId(budgetLines),
  }), [places, people, shootDays, vendors, budgetLines]);
}

export type LinkTargets = ReturnType<typeof useLinkTargets>;

interface LinkFieldProps {
  label: string;
  options: ReadonlyArray<LinkOption>;
  id: string | null | undefined;
  text: string;
  onChange: (next: { id: string | null; text: string }) => void;
  placeholder?: string;
  /** What the typed choice is called in the list ("Someone else…"). */
  otherLabel?: string;
  flex?: string;
}

/**
 * A field that links a record to a real row of the project (a place, a person, a shoot day, a vendor, a budget line), chosen
 * from the project's own; "Other" types a name that is not in the list yet, kept as a label with no link. Typing a name that
 * matches exactly one row links it, so a person who types never loses the link.
 */
export function LinkField({ label, options, id, text, onChange, placeholder, otherLabel = 'Other (type it)…', flex = '1 1 160px' }: LinkFieldProps) {
  const [other, setOther] = useState(false);
  const free = other || options.length === 0 || (!id && text.trim() !== '');
  const linked = id ? options.find((o) => o.id === id) : undefined;
  if (free) {
    return (
      <div className={s.field} style={{ flex }}>
        <span className={s.label}>{label}</span>
        <div className={s.row} style={{ gap: 6 }}>
          <Input size="sm" style={{ flex: 1 }} aria-label={`${label} (typed)`} value={text} placeholder={placeholder}
            onChange={(e) => { const hit = matchOption(e.target.value, options); onChange({ id: hit?.id ?? null, text: e.target.value }); }} />
          {options.length > 0 && <Button variant="quiet" size="sm" onClick={() => { setOther(false); onChange({ id: null, text: '' }); }}>Pick</Button>}
        </div>
        {linked && <span className={s.hint} role="status">Linked to {linked.label}</span>}
      </div>
    );
  }
  return (
    <div className={s.field} style={{ flex }}>
      <span className={s.label} aria-hidden>{label}</span>
      <Select
        size="sm"
        aria-label={label}
        value={id ?? ''}
        onChange={(e) => {
          if (e.target.value === OTHER) { setOther(true); onChange({ id: null, text: '' }); return; }
          const o = options.find((x) => x.id === e.target.value);
          onChange({ id: o?.id ?? null, text: o?.label ?? '' });
        }}
      >
        <option value="">{`Choose…`}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.hint && o.hint !== o.label ? `${o.label} (${o.hint})` : o.label}</option>)}
        <option value={OTHER}>{otherLabel}</option>
      </Select>
    </div>
  );
}
