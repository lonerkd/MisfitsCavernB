'use client';

import { Input } from '@/components/ui/Input';
import { VerticalFadeScroller } from '@/components/ui/fades';
import { Button } from '@/components/ui/Button';
import { undoableDelete } from '@/lib/os/undo-rows';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import Avatar from '@/components/ui/Avatar';
import { getCastingsForProject, setCasting, removeCasting, listCastingNotes, listAllCastingNotes, listAllCandidates, addCastingNote, deleteCastingNote, listAuditions, scheduleAudition, cancelAudition, listCastingHistory, historyName, type Casting, type CastingNote, type CastingAudition, type CastingHistoryEntry } from '@/lib/supabase/casting';
import { castingSheetDoc } from '@/lib/casting/casting-print';
import { PrintButton } from '@/components/ui/PrintButton';
import { logActivity } from '@/lib/supabase/activity';
import { useCharacterMedia, useCharacters, useSceneCharacters, useSignedUrls, mediaSrc, type Media } from '@/lib/studio';
import { castByScene, castOfScene } from '@/lib/film/cast';
import { List as Users } from 'lucide-react';
import { useStudio } from './StudioContext';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from '@/components/roles/NeedsCapability';
import { useScriptCharacters } from './production/useScriptCharacters';
import { useRecordFind } from './toolFind';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { MediaThumbVisual } from './media/MediaThumb';
import { readable } from '@/lib/util/color';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { ErrorBar } from './ui';
import { CandidateShortlist } from './CandidateShortlist';
import { AuditionDays } from './AuditionDays';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

type CrewRow = { id: string; user_id: string; role: string; craft?: string | null; profiles?: { username?: string | null; avatar_url?: string | null } | null };

/**
 * A casting call on Jobs, written from the script: accepting someone there
 * casts them as the character and adds them to the crew.
 */
function castingCallHref(projectTitle: string, character: string, characterId: string | null, fp: { sceneNums: number[]; days: number[] }) {
  const where = fp.sceneNums.length
    ? `${fp.sceneNums.length} scene${fp.sceneNums.length === 1 ? '' : 's'} over ${fp.days.length} shoot day${fp.days.length === 1 ? '' : 's'}`
    : 'scenes to be scheduled';
  const description = `Casting ${character} in ${projectTitle}, ${where}. Tell us about your experience and send a reel or self-tape.`;
  return `/jobs?${new URLSearchParams({ title: `Casting: ${character}`, role: 'Actor', character, ...(characterId ? { characterId } : {}), description }).toString()}`;
}

const NOT_IN_HISTORY = 'Its line in the decision history did not save, so it is missing from the list below.';

/** Who plays whom: characters from the selected script, cast from the crew. */
export function CastingBoard({ crew, crewUnknown }: { crew: CrewRow[]; /** The crew has not been read (still loading, or the read failed). */ crewUnknown?: boolean }) {
  const { project, userId, scriptId, scriptFormat, scenes, mediaById } = useStudio();
  const projectId = project.id;
  // Everyone on the crew sees who is cast; deciding it is `casting.decide` (the database says so).
  const caps = useMyCapabilities(projectId);
  const decides = caps.can('casting.decide');
  const { toast } = useToast();
  const confirm = useConfirm();
  const { chars: scriptChars, status } = useScriptCharacters(scriptId, userId, scriptFormat);
  const chars = scriptChars.map((c) => ({ id: c.row?.id, name: c.name, color: c.color }));
  const loading = useLoadingHold(status === 'loading');
  const [castings, setCastings] = useState<Record<string, Casting>>({});
  // The project whose castings have been read. Until then (and after a failed read) who is cast is unknown, not nobody:
  // casting over a role that only looks open would replace the real casting, and undoing that would delete it.
  const [readFor, setReadFor] = useState<string | null>(null);
  const findable = useMemo(() => chars.map((c) => ({ ...c, performer: castings[c.name.toUpperCase()]?.username ?? '' })), [chars, castings]);
  const { shown: shownChars } = useRecordFind(findable as unknown as Array<Record<string, unknown>>);
  const [selected, setSelected] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [notes, setNotes] = useState<CastingNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [auditions, setAuditions] = useState<CastingAudition[]>([]);
  const [auditionUser, setAuditionUser] = useState('');
  const [auditionAt, setAuditionAt] = useState('');
  const [history, setHistory] = useState<CastingHistoryEntry[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const characterLooks = useCharacterMedia(projectId);
  const storyCharacters = useCharacters(projectId);
  const sceneLinks = useSceneCharacters(projectId);
  const castByScn = useMemo(() => castByScene(sceneLinks.rows, storyCharacters.rows), [sceneLinks.rows, storyCharacters.rows]);
  const looks = useMemo(() => {
    const m: Record<string, Media[]> = {};
    for (const l of characterLooks.rows) {
      const item = mediaById.get(l.media_id);
      if (item) (m[l.character_id] ||= []).push(item);
    }
    return m;
  }, [characterLooks.rows, mediaById]);
  const signed = useSignedUrls(characterLooks.rows.map((l) => mediaById.get(l.media_id)?.storage_path));

  // What could not be read is said: a failed read must not show as roles still open, or as no notes, auditions or decisions.
  const [unread, setUnread] = useState<ReadonlySet<string>>(new Set());
  const [attempt, setAttempt] = useState(0);
  const mark = useCallback((what: string, failed: boolean) => setUnread((cur) => {
    if (cur.has(what) === failed) return cur;
    const next = new Set(cur);
    if (failed) next.add(what); else next.delete(what);
    return next;
  }), []);
  const loadCastings = useCallback(() => getCastingsForProject(projectId).then(
    (c) => { setCastings(c); setReadFor(projectId); mark('who is cast', false); },
    () => { setReadFor(null); mark('who is cast', true); },
  ), [projectId, mark]);
  useEffect(() => { void loadCastings(); }, [loadCastings, attempt]);
  useEffect(() => {
    void listCastingHistory(projectId).then(
      (h) => { setHistory(h); mark('the history', false); },
      () => { setHistory([]); mark('the history', true); },
    );
  }, [projectId, castings, attempt, mark]);
  const selectedId = useMemo(() => chars.find((c) => c.name === selected)?.id ?? null, [chars, selected]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    void listCastingNotes(projectId, selected, selectedId).then(
      (n) => { if (active) { setNotes(n); mark('the notes', false); } },
      () => { if (active) { setNotes([]); mark('the notes', true); } },
    );
    void listAuditions(projectId, selected, selectedId).then(
      (a) => { if (active) { setAuditions(a); mark('the auditions', false); } },
      () => { if (active) { setAuditions([]); mark('the auditions', true); } },
    );
    return () => { active = false; };
  }, [projectId, selected, selectedId, castings, attempt, mark]);
  // The script's characters changed: keep the selection if it's still one of them.
  useOnChange(scriptChars, () => setSelected((prev) => (prev && chars.some((c) => c.name === prev) ? prev : chars[0]?.name ?? null)));

  const footprint = (name: string) => {
    const up = name.toUpperCase();
    const inScenes = scenes.rows.filter((sc) => castOfScene(sc, castByScn).includes(up));
    const days = Array.from(new Set(inScenes.map((sc) => sc.shoot_day || 1))).sort((a, b) => a - b);
    return { sceneNums: inScenes.map((sc) => sc.scene_number).sort((a, b) => a - b), days };
  };

  const known = readFor === projectId;

  const assign = async (crewUserId: string) => {
    if (!selected) return;
    if (!known) { toast('Who is cast has not been read yet, so nothing was changed.', 'error'); return; }
    try {
      const casting = castings[selected.toUpperCase()];
      const origin = undoOrigin();
      const who = selected;
      const before = casting?.crew_user_id ?? null;
      const saved = await setCasting(projectId, casting?.character_id || selected, selected, crewUserId, userId!);
      pushUndo(`Cast ${who}`, async () => {
        if (before) await setCasting(projectId, casting?.character_id || who, who, before, userId!);
        else await removeCasting(projectId, casting?.character_id || who, who, userId!);
        await loadCastings();
      }, origin, undefined, async () => {
        await setCasting(projectId, casting?.character_id || who, who, crewUserId, userId!);
        await loadCastings();
      });
      logActivity(`cast a performer as ${selected}`, 'project', projectId);
      await loadCastings();
      setAssigning(false);
      toast(saved.historyRecorded ? `Cast ${selected}` : `Cast ${selected}. ${NOT_IN_HISTORY}`, 'success');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not cast the role. Try again.', 'error'); }
  };
  const clearCasting = async (name: string) => {
    try { 
      const casting = castings[name.toUpperCase()];
      if (!casting) return;
      const origin = undoOrigin();
      const removed = await removeCasting(projectId, casting.character_id, name, userId!);
      pushUndo(`Reopened casting for ${name}`, async () => { await setCasting(projectId, casting.character_id, name, casting.crew_user_id, userId!); await loadCastings(); }, origin, undefined, async () => { await removeCasting(projectId, casting.character_id, name, userId!); await loadCastings(); });
      logActivity(`reopened casting for ${name}`, 'project', projectId); 
      await loadCastings(); 
      toast(removed.historyRecorded ? `${name} reopened` : `${name} reopened. ${NOT_IN_HISTORY}`, 'info'); 
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not update the casting. Try again.', 'error'); }
  };
  const addNote = async () => {
    if (!selected || !noteDraft.trim()) return;
    try { await addCastingNote(projectId, selected, noteDraft.trim(), userId, selectedId); setNoteDraft(''); await loadCastings(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not add the note. Try again.', 'error'); }
  };
  const removeNote = async (id: string) => {
    if (!await confirm('Remove this note? Ctrl/⌘ Z brings it back.')) return;
    try { await undoableDelete({ label: 'Removed a casting note', sources: [{ table: 'casting_notes', column: 'id', value: id }], remove: () => deleteCastingNote(id), after: () => loadCastings(), redoAfter: () => setNotes((n) => n.filter((x) => x.id !== id)) }); setNotes((n) => n.filter((x) => x.id !== id)); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not remove the note. Try again.', 'error'); }
  };
  // What the printed sheet needs beyond the board's own state: every role's notes and shortlist, kept fresh so the button builds at once.
  const [sheetNotes, setSheetNotes] = useState<Array<CastingNote & { character_name: string }>>([]);
  const [sheetCands, setSheetCands] = useState<Awaited<ReturnType<typeof listAllCandidates>>>([]);
  const [sheetTick, setSheetTick] = useState(0);
  // The project each of the sheet's two reads last succeeded for: a sheet built from a failed read would look complete and not be.
  const [sheetNotesFor, setSheetNotesFor] = useState<string | null>(null);
  const [sheetCandsFor, setSheetCandsFor] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void listAllCastingNotes(projectId).then(
      (n) => { if (active) { setSheetNotes(n); setSheetNotesFor(projectId); mark('every role’s notes', false); } },
      () => { if (active) { setSheetNotesFor(null); mark('every role’s notes', true); } },
    );
    void listAllCandidates(projectId).then(
      (c) => { if (active) { setSheetCands(c); setSheetCandsFor(projectId); mark('every role’s shortlist', false); } },
      () => { if (active) { setSheetCandsFor(null); mark('every role’s shortlist', true); } },
    );
    return () => { active = false; };
  }, [projectId, castings, notes, sheetTick, attempt, mark]);
  const sheetDoc = () => {
    if (!known) throw new Error('Who is cast has not been read yet. A sheet printed now would show roles as uncast.');
    if (sheetNotesFor !== projectId || sheetCandsFor !== projectId) throw new Error('The sheet’s notes and shortlists have not been read yet, so it would print incomplete.');
    return castingSheetDoc({
    project: project.title, accent: project.accent_color, logo: project.logo_url,
    generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    roles: chars.map((c) => {
      const up = c.name.toUpperCase();
      return {
        character: c.name,
        cast: castings[up]?.username ?? (castings[up] ? 'Crew member' : null),
        candidates: sheetCands.filter((x) => (c.id && x.character_id ? x.character_id === c.id : x.character_name === up)).map((x) => ({ name: x.name, status: x.status, reel: x.reel_url, note: x.note })),
        notes: sheetNotes.filter((n) => (c.id && n.character_id ? n.character_id === c.id : n.character_name === up)).map((n) => n.note),
      };
    }),
    });
  };
  const schedule = async () => {
    if (!selected || !auditionUser || !auditionAt) return;
    try {
      await scheduleAudition(projectId, selected, auditionUser, new Date(auditionAt).toISOString(), userId, undefined, selectedId);
      setAuditionAt(''); setAuditionUser('');
      await loadCastings();
      toast('Audition scheduled', 'success');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not schedule the audition. Try again.', 'error'); }
  };
  const cancelAud = async (id: string) => {
    if (!await confirm('Cancel this audition? Ctrl/⌘ Z brings it back.')) return;
    try {
      await undoableDelete({ label: 'Cancelled an audition', sources: [{ table: 'casting_auditions', column: 'id', value: id }], remove: () => cancelAudition(id), after: () => setAttempt((n) => n + 1), redoAfter: () => setAuditions((a) => a.filter((x) => x.id !== id)) });
      setAuditions((a) => a.filter((x) => x.id !== id));
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not cancel the audition. Try again.', 'error'); }
  };

  // A decision reads under its character's current name (the row keeps the name it was made under).
  const characterName = useMemo(() => new Map(storyCharacters.rows.map((c) => [c.id, c.name])), [storyCharacters.rows]);
  const sel = chars.find(c => c.name === selected) || null;
  const castCount = !known ? '?' : chars.filter(c => castings[c.name.toUpperCase()]).length;

  // A link that says "cast them" (…&view=cast#casting-board) lands here, not on the list above the board.
  const arrived = useRef(false);
  useEffect(() => {
    if (loading || arrived.current || typeof window === 'undefined' || window.location.hash !== '#casting-board') return;
    arrived.current = true;
    requestAnimationFrame(() => document.getElementById('casting-board')?.scrollIntoView({ block: 'start' }));
  }, [loading]);

  return (
    <div id="casting-board" style={{ marginTop: 8, scrollMarginTop: 72 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18, fontSize: 13, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>
        <Users size={16} /> Casting Board
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', fontWeight: 400 }}>· {castCount}/{chars.length} cast · from ScriptOS</span>
        <span style={{ marginLeft: 'auto' }}><PrintButton label="the casting sheet" build={sheetDoc} /></span>
      </div>
      {unread.size > 0 && <div style={{ marginBottom: 12 }}><ErrorBar message={`Could not read ${Array.from(unread).join(', ')}. What shows below is incomplete.`} onRetry={() => setAttempt((n) => n + 1)} /></div>}
      <AuditionDays projectId={projectId} projectTitle={project.title} accent={project.accent_color} logo={project.logo_url} userId={userId ?? null} canEdit={decides} refreshKey={sheetTick} />
      {loading && <SkeletonList label="Loading the casting board" rows={3} height={56} />}
      {!loading && chars.length === 0 && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>Write characters in ScriptOS to populate the casting board.</div>}
      {!loading && chars.length > 0 && (
        <div className="mc-collapse" style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignSelf: 'start', position: 'sticky', top: 8 }}>
            {(() => {
              const list = shownChars as unknown as typeof chars;
              const row = (c: (typeof chars)[number]) => {
              const cast = castings[c.name.toUpperCase()];
              const active = selected === c.name;
              return (
                <button key={c.name} onClick={() => { setSelected(c.name); setAssigning(false); }} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', textAlign: 'left',
                  background: active ? `${c.color}18` : 'rgba(var(--ink-rgb), 0.02)',
                  border: `1px solid ${active ? `${c.color}55` : 'rgba(var(--ink-rgb), 0.06)'}`,
                  borderLeft: `3px solid ${c.color}`, borderRadius: 8, cursor: 'pointer',
                }}>
                  <span style={{ flex: 1, fontFamily: 'var(--display)', fontSize: '1rem', letterSpacing: '-0.02em', color: active ? readable(c.color) : 'var(--fg)' }}>{c.name}</span>
                  {!known ? (
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>unknown</span>
                  ) : cast ? (
                    <span title={`Cast: ${cast.username || 'crew'}`} style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)', flexShrink: 0 }} />
                  ) : (
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>open</span>
                  )}
                </button>
              );
              };
              // Many characters: the few who carry the most scenes stay on show; everyone else scrolls.
              if (list.length <= 8) return list.map(row);
              const counts = new Map(list.map((c) => [c.name, footprint(c.name).sceneNums.length]));
              const max = Math.max(...counts.values());
              const lead = max > 0
                ? [...list].sort((a, b) => (counts.get(b.name) ?? 0) - (counts.get(a.name) ?? 0)).filter((c) => (counts.get(c.name) ?? 0) >= Math.max(2, max / 2)).slice(0, 5)
                : [];
              const leadNames = new Set(lead.map((c) => c.name));
              // A selected character outside the leads stays visible inside the list, so the pick never vanishes.
              const rest = list.filter((c) => !leadNames.has(c.name));
              return (
                <>
                  {lead.length > 0 && <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)' }}>Leads</div>}
                  {lead.map(row)}
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginTop: 4 }}>{lead.length > 0 ? `Everyone else (${rest.length})` : `All characters (${rest.length})`}</div>
                  <VerticalFadeScroller maxHeight="50dvh" aria-label="Characters" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {rest.map(row)}
                  </VerticalFadeScroller>
                </>
              );
            })()}
          </div>

          {sel && (() => {
            const cast = castings[sel.name.toUpperCase()];
            const looksFor = sel.id ? (looks[sel.id] || []) : [];
            const fp = footprint(sel.name);
            return (
              <div
                onDragOver={(e) => { if (e.dataTransfer.types.includes('text/cast-crew')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
                onDrop={(e) => {
                  const crewId = e.dataTransfer.getData('text/cast-crew');
                  if (crewId) { e.preventDefault(); void assign(crewId); }
                }}
                style={{ background: 'rgba(var(--ink-rgb), 0.02)', border: `1px solid ${sel.color}33`, borderRadius: 14, padding: 24 }}
              >
                <div style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', letterSpacing: '-0.02em', color: sel.color, marginBottom: 20 }}>{sel.name}</div>

                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>Casting</div>
                {!known ? (
                  <p role="status" style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', marginBottom: 24 }}>Who is cast is not known yet.</p>
                ) : cast ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, background: 'color-mix(in srgb, var(--ok) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ok) 25%, transparent)', borderRadius: 8, marginBottom: 24 }}>
                    <Avatar src={cast.avatar_url} name={cast.username || 'Crew'} size={38} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{cast.username || 'Crew member'}</div>
                      <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ok)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>Cast</div>
                    </div>
                    {decides && <Button onClick={() => setAssigning(a => !a)} variant="quiet" size="sm">Recast</Button>}
                    {decides && <Button onClick={() => clearCasting(sel.name)} variant="danger" size="sm">Remove</Button>}
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px dashed rgba(var(--ink-rgb), 0.14)', borderRadius: 8, marginBottom: assigning ? 12 : 24 }}>
                    <span style={{ flex: 1, fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)' }}>Open, not yet cast{!caps.loading && !decides ? ' · the people who decide casting assign it' : ''}</span>
                    {!caps.loading && !decides && <NeedsCapability projectId={project.id} capability="casting.decide" lead="" />}
                    {decides && <button onClick={() => setAssigning(a => !a)} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: readable(sel.color), background: `${sel.color}14`, border: `1px solid ${sel.color}44`, borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}>Assign crew</button>}
                    <Link href={castingCallHref(project.title, sel.name, sel.id ?? null, fp)} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--jobs-text)', background: 'color-mix(in srgb, var(--accent) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)', borderRadius: 8, padding: '6px 12px', textDecoration: 'none' }}>Post a casting call →</Link>
                  </div>
                )}

                {known && assigning && (
                  <div style={{ marginBottom: 24, padding: 12, background: 'var(--sunken)', borderRadius: 8 }}>
                    {crewUnknown ? (
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>The crew has not been read, so there is no one to pick yet.</span>
                    ) : crew.length === 0 ? (
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>No crew recruited yet. Recruit talent in the Crew tab, or post the role to Jobs.</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {crew.map((m) => {
                          const on = compare.includes(m.user_id);
                          return (
                            <div key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <button draggable onDragStart={(e) => { e.dataTransfer.setData('text/cast-crew', m.user_id); e.dataTransfer.effectAllowed = 'copy'; }} onClick={() => assign(m.user_id)} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'rgba(var(--ink-rgb), 0.03)', border: '1px solid rgba(var(--ink-rgb), 0.07)', borderRadius: 8, cursor: 'grab', textAlign: 'left' }}>
                                <Avatar src={m.profiles?.avatar_url} name={m.profiles?.username || 'Crew'} size={28} />
                                <span style={{ flex: 1, fontSize: 12 }}>{m.profiles?.username || 'Unknown'}</span>
                                <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)' }}>{m.craft || (m.role === 'lead' ? 'Lead' : 'Crew')}</span>
                              </button>
                              <button type="button" onClick={() => setCompare((c) => (on ? c.filter((x) => x !== m.user_id) : c.length >= 3 ? c : [...c, m.user_id]))} aria-pressed={on} title="Compare" style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)', background: on ? 'rgba(var(--ink-rgb), 0.1)' : 'none', color: on ? 'var(--fg-strong)' : 'var(--fg-muted)', cursor: 'pointer', fontSize: 11 }}>⇄</button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {compare.length >= 2 && (
                      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${compare.length}, 1fr)`, gap: 8, marginTop: 10 }}>
                        {compare.map((id) => {
                          const m = crew.find((x) => x.user_id === id);
                          if (!m) return null;
                          return (
                            <div key={id} style={{ padding: 12, background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid var(--line)', borderRadius: 8, display: 'grid', gap: 6, justifyItems: 'center' }}>
                              <Avatar src={m.profiles?.avatar_url} name={m.profiles?.username || 'Crew'} size={44} />
                              <div style={{ fontSize: 13, fontWeight: 600 }}>{m.profiles?.username || 'Unknown'}</div>
                              <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)' }}>{m.craft || (m.role === 'lead' ? 'Lead' : 'Crew')}</div>
                              <Button type="button" onClick={() => assign(id)} variant="primary" size="sm">Cast</Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', marginTop: 8 }}>Drag a person onto the role, or click to cast.</div>
                  </div>
                )}

                <CandidateShortlist projectId={projectId} character={sel.name} characterId={sel.id ?? null} userId={userId ?? null} canEdit={decides} crew={crew} onCast={known ? (id) => void assign(id) : undefined} onChanged={() => setSheetTick((t) => t + 1)} />

                {/* Notes, auditions and the history follow Decide casting, like the rest of casting (20261212000100). */}
                {decides && crew.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
                    <select value={auditionUser} onChange={(e) => setAuditionUser(e.target.value)} aria-label="Candidate" style={{ flex: 1, background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', fontSize: 12 }}>
                      <option value="">Candidate…</option>
                      {crew.map((m) => <option key={m.id} value={m.user_id}>{m.profiles?.username || 'Crew'}</option>)}
                    </select>
                    <Input type="datetime-local" value={auditionAt} onChange={(e) => setAuditionAt(e.target.value)} aria-label="Audition time" size="sm" />
                    <Button type="button" onClick={() => void schedule()} disabled={!auditionUser || !auditionAt} variant="primary" size="sm">Schedule</Button>
                  </div>
                )}

                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>Auditions</div>
                <div style={{ display: 'grid', gap: 6, marginBottom: 24 }}>
                  {auditions.length === 0 && !unread.has('the auditions') && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>None scheduled.</div>}
                  {auditions.map((a) => (
                    <div key={a.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.07)', borderRadius: 8 }}>
                      <span style={{ flex: 1, fontSize: 12 }}>{new Date(a.scheduled_at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                      {decides && <Button type="button" onClick={() => void cancelAud(a.id)} aria-label="Cancel audition" variant="ghost" size="sm">×</Button>}
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>History</div>
                <div style={{ display: 'grid', gap: 4, marginBottom: 24 }}>
                  {history.length === 0 && !unread.has('the history') && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>No decisions yet.</div>}
                  {history.slice(0, 8).map((h) => {
                    const { name, was } = historyName(h, (id) => characterName.get(id));
                    return (
                      <div key={h.id} style={{ display: 'flex', gap: 8, fontSize: 12 }}>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{h.created_at ? new Date(h.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : ''}</span>
                        <span><strong>{name}</strong> {h.action}{was && <span style={{ color: 'var(--fg-dim)' }}> (as {was})</span>}</span>
                      </div>
                    );
                  })}
                </div>

                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>Look-board</div>
                {looksFor.length > 0 ? (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
                    {looksFor.map(l => (
                      <div key={l.id} style={{ width: 80, height: 80, borderRadius: 8, overflow: 'hidden', border: `1px solid ${sel.color}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--sunken)' }} title={l.title || 'look'}>
                        <MediaThumbVisual media={l} src={mediaSrc(l, signed)} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', marginBottom: 24 }}>No looks yet. Add them to this character in the Character Bible (Story).</div>
                )}

                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>Notes</div>
                <div style={{ display: 'grid', gap: 6, marginBottom: 24 }}>
                  {notes.length === 0 && !unread.has('the notes') && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>No notes yet.</div>}
                  {notes.map((n) => (
                    <div key={n.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: 8, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.07)', borderRadius: 8 }}>
                      <span style={{ flex: 1, fontSize: 12 }}>{n.note}</span>
                      {decides && <Button onClick={() => void removeNote(n.id)} aria-label="Remove note" variant="ghost" size="sm">×</Button>}
                    </div>
                  ))}
                  {!caps.loading && !decides && <div style={{ fontSize: 12, color: 'var(--fg-dim)' }}>Casting notes and auditions are written by the people who decide casting.</div>}
                  {decides && <div style={{ display: 'flex', gap: 6 }}>
                    <input value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Add a note…" style={{ flex: 1, background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px', color: 'var(--fg)', fontSize: 12 }} />
                    <Button onClick={() => void addNote()} disabled={!noteDraft.trim()} variant="primary" size="sm">Add</Button>
                  </div>}
                </div>

                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>Footprint</div>
                {fp.sceneNums.length > 0 ? (
                  <div>
                    <div style={{ display: 'flex', gap: 20, marginBottom: 10, fontFamily: 'var(--mono)', fontSize: 12 }}>
                      <span><span style={{ color: sel.color, fontSize: 18, fontWeight: 700 }}>{fp.sceneNums.length}</span> <span style={{ color: 'var(--fg-dim)' }}>scenes</span></span>
                      <span><span style={{ color: sel.color, fontSize: 18, fontWeight: 700 }}>{fp.days.length}</span> <span style={{ color: 'var(--fg-dim)' }}>shoot day{fp.days.length === 1 ? '' : 's'}</span></span>
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {fp.sceneNums.map(n => (
                        <span key={n} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 4, padding: '2px 7px' }}>#{n}</span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>Not tagged into any scene yet. Add this character to the scenes’ cast lists in the schedule.</div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
