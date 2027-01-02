'use client';

import { undoableDelete } from '@/lib/os/undo-rows';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import EmptyState from '@/components/ui/EmptyState';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { ArrowRight, ChevronDown, MapPin, PenLine, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import {
  LOCATION_STATUS, PERMIT_STATE, locationReadiness, locationRows, mapHref, studio, useProjectLocations, useShootDays,
  type LocationPatch, type LocationRow, type ProjectLocation, type ShootDay,
} from '@/lib/studio';
import { deviceZone, placeLight } from '@/lib/film/studio';
import { PlacePicker } from './PlacePicker';
import { LocationsMap } from './LocationsMap';
import { useStudio } from '../StudioContext';
import { cx } from '../ui';
import { PrintButton } from '@/components/ui/PrintButton';
import { PanelLoading } from '@/components/ui/Loading';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import { locationsDoc } from '@/lib/studio/locations-print';
import { worldLocations, type Appearance, type WorldLocation } from '@/lib/studio/world';
import { ToolHeader } from '../ToolHeader';
import { PlaceBoards } from './PlaceBoards';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { LongListNav, longListKeyDown, useLongListChoice } from '@/components/ui/LongListNav';
import { findJumpTarget } from '@/lib/ui/long-list';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { useLiveRows } from '@/lib/studio/live';
import { listRecordLinkSummary, type RecordLinkSummary } from '@/lib/supabase/productionRecords';
import { recordsByTarget, type KindCount } from '@/lib/studio/record-links';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

// Open-data photos and details load on demand, so their code stays off the page until a location is placed.
const PlaceAbout = lazyPanel(() => import('./PlaceAbout').then((m) => m.PlaceAbout), { what: 'Photos and details' });

// The cross-place checks and the world bible load when the view does, not with the Studio.
const WorldInsights = lazyPanel(() => import('../WorldInsights').then((m) => m.WorldInsights), { loading: () => <p className={s.hint}>Reading what the script says about its places…</p> });

/**
 * Every place the script goes, as a record the production fills in: where it
 * is, who to call, whether it's confirmed, the permit, the cost. Scenes link
 * by the heading's location name, so the list follows the script. The
 * readiness board blocks scenes at a location that isn't locked down, and the
 * call sheet offers its address. Told where it is (coordinates), it shows the
 * light on each day it shoots.
 */
export function LocationsView() {
  const { project, scenes, scriptId } = useStudio();
  const records = useProjectLocations(project.id);
  const days = useShootDays(project.id);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState('');
  const { toast } = useToast();

  const rows = useMemo(() => locationRows(scenes.rows, records.rows), [scenes.rows, records.rows]);
  // The permits, scouts, safety notes and rehearsals that name each place by its record, counted on its line.
  const linked = useLiveRows<RecordLinkSummary>({
    scope: project.id, table: 'production_records', filter: `project_id=eq.${project.id}`,
    load: () => listRecordLinkSummary(project.id), keyOf: (r) => String(r.id),
    exclude: (r) => !r.location_id, copy: 'production_records-places',
  });
  const linkedByPlace = useMemo(() => recordsByTarget(linked.rows, 'location_id'), [linked.rows]);
  const waiting = useLoadingHold(scenes.status === 'loading' && rows.length === 0);
  const world = useMemo(() => new Map(worldLocations(scenes.rows, records.rows, days.rows).map((w) => [w.name, w])), [scenes.rows, records.rows, days.rows]);
  const [busyAdd, setBusyAdd] = useState<string | null>(null);
  const [density, setDensity] = useLongListChoice('mc_longlist_density', ['comfortable', 'compact'], 'comfortable');
  // Places scenes name that have no record yet: offered as an add, so the list a person fills in is complete.
  const unlisted = rows.filter((r) => !r.record && r.scenes.length > 0);
  const listed = rows.filter((r) => r.record || r.scenes.length === 0);
  const locked = rows.filter((r) => r.scenes.length && locationReadiness(r.name, r.record).ready).length;
  const inScript = rows.filter((r) => r.scenes.length).length;

  // A long list of places gets the shared bar: jump to a place by name, then open and focus it.
  const jumpToPlace = (query: string): boolean => {
    const at = findJumpTarget(listed.map((r) => ({ label: r.name, heading: r.name })), query);
    if (at < 0) return false;
    const name = listed[at].name;
    setOpen(name);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const li = document.getElementById('place-' + name.replace(/[^A-Z0-9]+/gi, '-'));
      li?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      li?.querySelector<HTMLElement>('[data-longlist-row]')?.focus({ preventScroll: true });
    }));
    return true;
  };

  const addOther = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = adding.trim();
    if (!name) return;
    try {
      const row = await studio.saveLocation(project.id, name, {});
      records.upsertLocal(row);
      setAdding('');
      setOpen(row.name);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add the location', 'error');
    }
  };

  const addPlace = async (name: string) => {
    setBusyAdd(name);
    try {
      const row = await studio.saveLocation(project.id, name, {});
      records.upsertLocal(row);
      setOpen(row.name);
      toast(`${row.name} added to Locations`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add the location', 'error');
    } finally {
      setBusyAdd(null);
    }
  };

  if (waiting) {
    return <PanelLoading label="Loading locations" minHeight={160} />;
  }

  // A place the script doesn't name is added by hand, with or without a script.
  const addForm = (
    <form onSubmit={addOther} className={s.row} style={{ gap: 8 }}>
      <Input size="sm" style={{ maxWidth: 280 }} placeholder="A location the script doesn’t name yet" aria-label="New location name"
        value={adding} maxLength={200} onChange={(e) => setAdding(e.target.value)} />
      <Button type="submit" variant="quiet" size="sm" disabled={!adding.trim()}><Plus size={12} /> Add</Button>
    </form>
  );

  if (scenes.status !== 'loading' && records.status !== 'error' && rows.length === 0) {
    return (
      <EmptyState icon={<MapPin size={26} />} title="No locations yet"
        subtitle="Every location in the script shows up here. You can also add one by hand."
        action={<div className={s.stack} style={{ alignItems: 'center', gap: 12 }}>
          {scriptId && <Link href={`/editor?script=${scriptId}`} className={s.btnPrimary}><PenLine size={12} /> Open the script</Link>}
          {addForm}
        </div>} />
    );
  }

  return (
    <div className={s.stack} style={{ maxWidth: 900 }}>
      <ToolHeader icon={<MapPin size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.locations} title="Locations" purpose="Every place the script uses, with its permit, contact and cost."
        progress={inScript > 0 ? { value: locked, of: inScript, label: 'locked down' } : null}
        next={inScript > locked ? { text: `${inScript - locked} location${inScript - locked === 1 ? '' : 's'} still to lock down. Open one to set its status and permit.` } : null}
        actions={rows.length > 0 ? <PrintButton label="the locations list" build={() => locationsDoc({
          project: project.title, accent: project.accent_color, logo: project.logo_url, format: (n) => n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
          generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
          rows: rows.map((r) => ({
            name: r.name, address: r.record?.address ?? null, contact: r.record?.contact ?? null,
            status: LOCATION_STATUS.find((x) => x.id === r.record?.status)?.label ?? 'Not set',
            permit: PERMIT_STATE.find((x) => x.id === r.record?.permit)?.label ?? '', cost: r.record?.cost ?? null,
            scenes: r.scenes.map((sc) => sc.scene_number), days: r.days, notes: r.record?.notes ?? null,
          })),
        })} /> : undefined} />
      {records.status === 'error' && <p className={s.hint} role="alert" style={{ color: 'var(--danger)' }}>{records.error}</p>}
      {scenes.status === 'error' && <p className={s.hint} role="alert" style={{ color: 'var(--danger)' }}>{scenes.error ?? 'Could not load the scenes, so where each place appears may be incomplete.'}</p>}
      {listed.length >= 8 && (
        <LongListNav label="Location list" jumpLabel="Jump to location" jumpPlaceholder="Jump to location… (cave)" missLabel="No location matches"
          onJump={jumpToPlace} density={density} onDensity={setDensity} />
      )}
      <LocationsMap onOpen={(name) => jumpToPlace(name)}
        placed={listed.flatMap((r) => (r.record?.latitude != null && r.record.longitude != null ? [{ name: r.name, latitude: r.record.latitude, longitude: r.record.longitude }] : []))}
        unplaced={listed.filter((r) => r.record && (r.record.latitude == null || r.record.longitude == null)).map((r) => r.name)} />
      <ul onKeyDown={longListKeyDown} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: density === 'compact' ? 4 : 8 }}>
        {listed.map((row) => (
          <LocationItem key={row.name} compact={density === 'compact'} row={row} linked={row.record ? linkedByPlace.get(row.record.id) : undefined} where={world.get(row.name)} days={days.rows} expanded={open === row.name} onToggle={() => setOpen(open === row.name ? null : row.name)}
            onSaved={(r) => records.upsertLocal(r)} onRenamed={(r) => { records.upsertLocal(r); setOpen(r.name); }} onRemoved={(id) => records.removeLocal(id)} />
        ))}
      </ul>
      {unlisted.length > 0 && (
        <section aria-labelledby="unlisted-places" data-testid="unlisted-places" className={s.stack} style={{ gap: 8 }}>
          <div>
            <h3 id="unlisted-places" className={s.panelTitle} style={{ margin: 0 }}>In the script, not in Locations · {unlisted.length}</h3>
            <p className={s.hint} style={{ margin: '4px 0 0' }}>Scenes are set at these places, but there is no record to fill in an address, a permit or a cost.</p>
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {unlisted.map((row) => {
              const w = world.get(row.name);
              return (
                <li key={row.name} className={s.panel} data-testid="unlisted-place" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 12px' }}>
                  <span style={{ flex: '1 1 200px', minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--display)', fontSize: '1.05rem', letterSpacing: '-0.02em' }}>{row.name}</span>
                    <span className={s.hint}>{row.scenes.length} scene{row.scenes.length === 1 ? '' : 's'}{w && w.appearances.length ? ` · scene${w.appearances.length === 1 ? '' : 's'} ${w.appearances.map((a) => a.number).join(', ')}` : ''}</span>
                  </span>
                  <Button type="button" variant="quiet" size="sm" disabled={busyAdd === row.name} onClick={() => void addPlace(row.name)} aria-label={`Add as location: ${row.name}`}>
                    <Plus size={12} aria-hidden /> Add as location
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {addForm}
      <WorldInsights scenes={scenes.rows} records={records.rows} days={days.rows} />
    </div>
  );
}

/** A place's rooms, named in its summary line: the first three, then how many more. */
const setList = (sets: string[]) => {
  const named = sets.slice(0, 3).map((n) => n.charAt(0) + n.slice(1).toLowerCase()).join(', ');
  return sets.length > 3 ? `${named} +${sets.length - 3}` : named;
};

function LocationItem({ compact, row, linked, where, days, expanded, onToggle, onSaved, onRenamed, onRemoved }: {
  compact?: boolean; row: LocationRow; linked?: KindCount[]; where?: WorldLocation; days: ShootDay[]; expanded: boolean; onToggle: () => void; onSaved: (r: ProjectLocation) => void; onRenamed: (r: ProjectLocation) => void; onRemoved: (id: string) => void;
}) {
  const { project } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const rec = row.record as ProjectLocation | null;
  const ready = locationReadiness(row.name, rec);
  const id = `loc-${row.name.replace(/[^A-Z0-9]+/g, '-')}`;

  const save = async (patch: LocationPatch) => {
    const origin = undoOrigin();
    const before = rec;
    try {
      onSaved(await studio.saveLocation(project.id, row.name, patch));
      if (before) {
        const back: LocationPatch = {};
        for (const k of Object.keys(patch) as Array<keyof LocationPatch>) (back as Record<string, unknown>)[k] = (before as unknown as Record<string, unknown>)[k] ?? null;
        pushUndo(`Changed ${row.name}`, async () => { onSaved(await studio.saveLocation(project.id, row.name, back)); }, origin, undefined, async () => { onSaved(await studio.saveLocation(project.id, row.name, patch)); });
      }
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not save the location', 'error'); }
  };
  const text = (key: 'address' | 'contact' | 'notes', value: string) => {
    const next = value.trim() || null;
    if ((rec?.[key] ?? null) !== next) void save({ [key]: next });
  };
  const rename = async (input: HTMLInputElement) => {
    if (!rec || input.value.trim().toUpperCase() === row.name) return;
    try { onRenamed(await studio.renameLocation(rec.id, input.value)); }
    catch (e) {
      input.value = rec.name; // a refused name does not stay in the box
      toast(e instanceof Error ? e.message : 'Could not rename the location', 'error');
    }
  };
  const remove = async () => {
    if (!rec || !(await confirm(`Remove the record for ${row.name}? ${row.scenes.length ? 'The scenes stay; the address, contact and permit go.' : ''} Ctrl/⌘ Z brings the record back.`))) return;
    try { await undoableDelete({ label: `Removed the record for ${row.name}`, sources: [{ table: 'project_locations', column: 'id', value: rec.id }, { table: 'project_documents', column: 'location_id', value: rec.id, relink: true }, { table: 'scenes', column: 'location_id', value: rec.id, relink: true }, { table: 'production_records', column: 'location_id', value: rec.id, relink: true }], remove: () => studio.deleteLocation(rec.id), after: () => onSaved(rec), redoAfter: () => onRemoved(rec.id) }); onRemoved(rec.id); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not remove it', 'error'); }
  };

  const status = LOCATION_STATUS.find((x) => x.id === rec?.status);
  // The light on each dated day this place shoots; nothing until it has coordinates.
  const zone = deviceZone();
  const lit = row.days
    .map((n) => ({ n, date: days.find((d) => d.day_number === n)?.shoot_date ?? null }))
    .map((d) => ({ ...d, light: placeLight(rec, d.date, zone) }))
    .filter((d): d is typeof d & { date: string; light: NonNullable<typeof d.light> } => !!d.light);
  const undated = row.days.filter((n) => !days.find((d) => d.day_number === n)?.shoot_date);
  const summary = [
    row.scenes.length ? `${row.scenes.length} scene${row.scenes.length === 1 ? '' : 's'}` : 'not in the script yet',
    row.sets.length ? `${row.sets.length} set${row.sets.length === 1 ? '' : 's'}: ${setList(row.sets)}` : null,
    row.days.length ? `day${row.days.length === 1 ? '' : 's'} ${row.days.join(', ')}` : null,
    row.exterior ? 'exterior' : null,
    row.night ? 'night' : null,
    linked?.length ? linked.map((k) => `${k.count} ${k.label.toLowerCase()}`).join(', ') : null,
  ].filter(Boolean).join(' · ');

  return (
    <li id={'place-' + row.name.replace(/[^A-Z0-9]+/gi, '-')} className={s.panel} style={{ padding: 0 }}>
      <button type="button" data-longlist-row onClick={onToggle} aria-expanded={expanded} aria-controls={id}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: compact ? '6px 12px' : '12px 12px', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: ready.ready ? 'var(--ok)' : rec ? 'var(--warn)' : 'rgba(var(--ink-rgb), 0.25)' }} aria-hidden />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--display)', fontSize: '1.05rem', letterSpacing: '-0.02em' }}>{row.name}</span>
          <span className={s.hint}>{summary}{rec?.address ? ` · ${rec.address}` : ''}</span>
        </span>
        <span className={s.hint} style={{ color: ready.ready ? 'var(--ok)' : undefined }}>
          {ready.ready ? 'Locked down' : rec ? `${status?.label ?? 'Scouting'}${rec.permit === 'needed' ? ' · permit needed' : rec.permit === 'applied' ? ' · permit pending' : ''}` : 'Not scouted'}
        </span>
        <ChevronDown size={14} aria-hidden style={{ transform: expanded ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }} />
      </button>
      {expanded && (
        <div id={id} className={s.stack} style={{ gap: 12, padding: '0 12px 12px' }}>
          <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <SteppedDisc compact label={`${row.name} status`} value={(rec?.status ?? 'scouting') as (typeof LOCATION_STATUS)[number]['id']}
              options={LOCATION_STATUS.map((st) => ({ value: st.id, label: st.label }))}
              onChange={(st) => void save({ status: st })} />
            <Select size="sm" aria-label={`${row.name} permit`} value={rec?.permit ?? 'unknown'} onChange={(e) => void save({ permit: e.target.value })} style={{ width: 'auto' }}>
              {PERMIT_STATE.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {rec && (
              <label className={s.stack} style={{ gap: 4 }}>
                <span className={s.hint}>Name (every scene at this place follows)</span>
                <Input size="sm" defaultValue={rec.name} key={`name:${rec.name}`} maxLength={200} onBlur={(e) => void rename(e.target)} />
              </label>
            )}
            <label className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Address</span>
              <Input size="sm" defaultValue={rec?.address ?? ''} key={`a:${rec?.address}`} maxLength={500} onBlur={(e) => text('address', e.target.value)} />
            </label>
            <label className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Contact (name, phone)</span>
              <Input size="sm" defaultValue={rec?.contact ?? ''} key={`c:${rec?.contact}`} maxLength={300} onBlur={(e) => text('contact', e.target.value)} />
            </label>
            <label className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Cost</span>
              <Input size="sm" type="number" min={0} step="0.01" defaultValue={rec?.cost ?? ''} key={`$:${rec?.cost}`}
                onBlur={(e) => { const v = e.target.value.trim(); const n = v ? Number(v) : null; if (n !== (rec?.cost ?? null) && (n === null || Number.isFinite(n))) void save({ cost: n }); }} />
            </label>
          </div>
          <PlacePicker name={row.name} value={{ latitude: rec?.latitude ?? null, longitude: rec?.longitude ?? null, timezone: rec?.timezone ?? null }} onChange={(next) => save(next)} />
          {rec?.latitude != null && rec.longitude != null && <PlaceAbout name={row.name} latitude={rec.latitude} longitude={rec.longitude} />}
          {rec?.latitude != null && (lit.length > 0 ? (
            <ul aria-label={`${row.name} light on its shoot days`} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {lit.map((d) => (
                <li key={d.n} className={s.hint}>
                  <span style={{ color: 'var(--fg)' }}>Day {d.n} · {new Date(`${d.date}T00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                  {' — '}
                  {d.light.polar === 'day' ? 'the sun doesn’t set' : d.light.polar === 'night' ? 'the sun doesn’t rise' : `sunrise ${d.light.sunrise} · magic hour from ${d.light.goldenStarts} · sunset ${d.light.sunset}`}
                </li>
              ))}
            </ul>
          ) : (
            <p className={s.hint} style={{ margin: 0 }}>{row.days.length ? 'Give its shoot days a date on the schedule to see the light.' : 'Its light shows here once its scenes are on a dated shoot day.'}</p>
          ))}
          {rec?.latitude != null && lit.length > 0 && undated.length > 0 && (
            <p className={s.hint} style={{ margin: 0 }}>No date yet for day{undated.length === 1 ? '' : 's'} {undated.join(', ')}.</p>
          )}
          <label className={s.stack} style={{ gap: 4 }}>
            <span className={s.hint}>Notes (access, parking, power, noise, hours)</span>
            <Textarea  rows={2} defaultValue={rec?.notes ?? ''} key={`n:${rec?.notes}`} maxLength={5000} onBlur={(e) => text('notes', e.target.value)} />
          </label>
          <Appearances name={row.name} where={where} />
          {rec && <PlaceBoards place={{ id: rec.id, name: rec.name }} />}
          <div className={s.row} style={{ gap: 8 }}>
            {rec?.address && <a href={mapHref(rec.address)} target="_blank" rel="noopener noreferrer" className={cx(s.btnGhost, s.small)}><MapPin size={12} /> Map<span className="sr-only"> (opens in a new tab)</span></a>}
            {rec && <Button type="button" variant="ghost" size="sm" onClick={() => void remove()}><Trash2 size={12} /> Remove record</Button>}
          </div>
        </div>
      )}
    </li>
  );
}

const dateLabel = (d: string) => new Date(`${d}T00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

/** The scenes set at this place, in script order, each with a jump to it in the editor. Read from the scenes; nothing is stored. */
function Appearances({ name, where }: { name: string; where?: WorldLocation }) {
  const { openInScript, scriptId } = useStudio();
  const list = where?.appearances ?? [];
  const meta = (a: Appearance) => [
    a.intExt, a.time, a.storyDay != null ? `story day ${a.storyDay}` : null,
    a.shootDay != null ? `shoot day ${a.shootDay}${a.shootDate ? ` · ${dateLabel(a.shootDate)}` : ''}` : 'not scheduled', a.pages ? `${a.pages} pp` : null,
  ].filter(Boolean).join(' · ');
  return (
    <section aria-label={`Where ${name} appears`} data-testid="appearances" className={s.stack} style={{ gap: 6 }}>
      <div className={s.hint} style={{ color: 'var(--fg)' }}>
        Where it appears · {list.length === 0 ? 'not in the script yet' : `${list.length} scene${list.length === 1 ? '' : 's'}${where?.pages ? ` · ${where.pages} pp` : ''}`}
      </div>
      {list.length === 0
        ? <p className={s.hint} style={{ margin: 0 }}>No scene is set here. A place a scene names shows up in the list without you adding it.</p>
        : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {list.map((a) => (
              <li key={a.sceneId} data-testid="appearance" style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <Button type="button" variant="ghost" size="sm" onClick={() => openInScript({ id: a.sceneId, script_id: a.scriptId ?? scriptId })} aria-label={`Sc ${a.number} — open scene ${a.number} in the script`}>
                  Sc {a.number} <ArrowRight size={12} aria-hidden />
                </Button>
                <span style={{ flex: '1 1 160px', minWidth: 0, fontSize: 13, color: 'var(--fg)' }}>{a.heading || `Scene ${a.number}`}</span>
                <span className={s.hint}>{meta(a)}</span>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
