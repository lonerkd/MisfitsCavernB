'use client';

import { Button } from '@/components/ui/Button';
import { GoogleContactPicker } from '@/components/google/GoogleContactPicker';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch, SteppedDisc } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { listCandidates, addCandidate, updateCandidate, deleteCandidate, restoreCandidate, listCandidatePhotos, listLibraryImages, attachCandidatePhoto, detachCandidatePhoto, listCandidateTapes, listLibraryTapes, attachCandidateTape, detachCandidateTape, forgetSharedReads, CANDIDATE_STATUSES, type CandidatePhoto, type CandidateTape, type CastingCandidate, type CandidateStatus } from '@/lib/supabase/casting';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { captureRows, restoreRows, undoableDelete } from '@/lib/os/undo-rows';
import { ErrorBar } from './ui';
import { CandidateCompare } from './CandidateCompare';
import { TapePlayer } from './TapePlayer';
import { TapeRequests } from './TapeRequests';

const MAX_COMPARE = 3;

const label = (s: CandidateStatus) => (s === 'shortlisted' ? 'Shortlisted' : s === 'callback' ? 'Callback' : 'Passed');
const field = { background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', fontSize: 12 } as const;

/** The shortlist for one role, side by side: who, their reel, a note and where they stand. Crew read; deciders write. */
// A candidate's photo or tape is one link row with no id of its own.
const linkOf = (table: string, candidateId: string, mediaId: string) => [{ table, column: 'candidate_id', value: candidateId, and: { media_id: mediaId }, orderBy: 'media_id' }];

export function CandidateShortlist({ projectId, character, characterId, userId, canEdit, crew, onCast, onChanged }: {
  projectId: string; character: string; characterId?: string | null; userId: string | null; canEdit: boolean;
  crew: Array<{ user_id: string; profiles?: { username?: string | null } | null }>;
  onCast?: (userId: string) => void;
  onChanged?: () => void;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [loaded, setRows] = useState<CastingCandidate[]>([]);
  // The role whose shortlist has been read, and the one whose read failed. Until a read succeeds the shortlist is unknown, not empty.
  const role = `${projectId}:${characterId ?? ''}:${character}`;
  const [readFor, setReadFor] = useState<string | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const reads = useRef(0);
  const known = readFor === role;
  const rows = known ? loaded : [];
  const [name, setName] = useState('');
  const [reel, setReel] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  // Up to three candidates picked to see side by side; the panel opens once two are picked and the reader asks for it.
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const togglePick = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_COMPARE ? p : [...p, id]));
  const compared = picked.map((id) => rows.find((r) => r.id === id)).filter((r): r is CastingCandidate => !!r);

  const [photos, setPhotos] = useState<Record<string, CandidatePhoto[]>>({});
  const [library, setLibrary] = useState<Array<{ id: string; title: string | null }>>([]);
  // Which library reads failed: an unread library is not one with nothing in it.
  const [imagesFailed, setImagesFailed] = useState(false);
  const [videosFailed, setVideosFailed] = useState(false);
  const [libraryTry, setLibraryTry] = useState(0);
  const loadPhotos = useCallback(() => listCandidatePhotos(projectId).then(setPhotos, (e) => { setPhotos({}); toast(e instanceof Error ? e.message : 'Could not load candidate photos', 'error'); }), [projectId, toast]);
  useEffect(() => { void loadPhotos(); }, [loadPhotos]);
  useEffect(() => {
    if (!canEdit) return;
    let active = true;
    void listLibraryImages(projectId).then((l) => { if (active) { setLibrary(l); setImagesFailed(false); } }, () => { if (active) { setLibrary([]); setImagesFailed(true); } });
    return () => { active = false; };
  }, [projectId, canEdit, libraryTry]);
  const [tapes, setTapes] = useState<Record<string, CandidateTape[]>>({});
  const [libraryTapes, setLibraryTapes] = useState<Array<{ id: string; title: string | null }>>([]);
  const loadTapes = useCallback(() => listCandidateTapes(projectId).then(setTapes, (e) => { setTapes({}); toast(e instanceof Error ? e.message : 'Could not load candidate tapes', 'error'); }), [projectId, toast]);
  useEffect(() => { void loadTapes(); }, [loadTapes]);
  useEffect(() => {
    if (!canEdit) return;
    let active = true;
    void listLibraryTapes(projectId).then((l) => { if (active) { setLibraryTapes(l); setVideosFailed(false); } }, () => { if (active) { setLibraryTapes([]); setVideosFailed(true); } });
    return () => { active = false; };
  }, [projectId, canEdit, libraryTry]);
  const attachTape = async (c: CastingCandidate, mediaId: string) => {
    if (!mediaId) return;
    try { await attachCandidateTape(projectId, c.id, mediaId); await loadTapes(); onChanged?.(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not add the tape', 'error'); }
  };
  const detachTape = async (c: CastingCandidate, mediaId: string) => {
    try { await undoableDelete({ label: `Removed a tape from ${c.name}`, sources: linkOf('casting_candidate_tapes', c.id, mediaId), remove: () => detachCandidateTape(c.id, mediaId), after: async () => { forgetSharedReads(); await loadTapes(); onChanged?.(); } }); setTapes((p) => ({ ...p, [c.id]: (p[c.id] ?? []).filter((x) => x.media_id !== mediaId) })); onChanged?.(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not remove the tape', 'error'); }
  };
  const attach = async (c: CastingCandidate, mediaId: string) => {
    if (!mediaId) return;
    try { await attachCandidatePhoto(projectId, c.id, mediaId); await loadPhotos(); onChanged?.(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not add the photo', 'error'); }
  };
  const detach = async (c: CastingCandidate, mediaId: string) => {
    try { await undoableDelete({ label: `Removed a photo from ${c.name}`, sources: linkOf('casting_candidate_photos', c.id, mediaId), remove: () => detachCandidatePhoto(c.id, mediaId), after: async () => { forgetSharedReads(); await loadPhotos(); onChanged?.(); } }); setPhotos((p) => ({ ...p, [c.id]: (p[c.id] ?? []).filter((x) => x.media_id !== mediaId) })); onChanged?.(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not remove the photo', 'error'); }
  };

  const load = useCallback(() => {
    const read = ++reads.current; // a slower read for the role just left must not land on this one
    return listCandidates(projectId, character, characterId ?? undefined).then(
      (r) => { if (read === reads.current) { setRows(r); setReadFor(role); setFailedFor(null); } },
      () => { if (read === reads.current) { setReadFor(null); setFailedFor(role); } },
    );
  }, [projectId, character, characterId, role]);
  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    try {
      const match = crew.find((m) => (m.profiles?.username ?? '').toLowerCase() === name.trim().toLowerCase());
      await addCandidate(projectId, character, { name, reel_url: reel, note, user_id: match?.user_id ?? null, character_id: characterId ?? null }, userId ?? undefined);
      setName(''); setReel(''); setNote('');
      await load();
      onChanged?.();
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not add the candidate', 'error'); }
    finally { setBusy(false); }
  };
  const setStatus = async (c: CastingCandidate, status: CandidateStatus) => {
    try { await updateCandidate(c.id, { status }); setRows((r) => r.map((x) => (x.id === c.id ? { ...x, status } : x))); onChanged?.(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not update', 'error'); }
  };
  const remove = async (c: CastingCandidate) => {
    if (!await confirm(`Remove ${c.name} from the shortlist? Ctrl/⌘ Z brings them back with their photos, tapes and audition bookings.`)) return;
    const origin = undoOrigin();
    const photoIds = (photos[c.id] ?? []).map((x) => x.media_id); // removed with the candidate: Undo attaches them again
    const tapeIds = (tapes[c.id] ?? []).map((x) => x.media_id);
    try {
      // Their audition-day bookings go with them (the slots cascade): read them first so Undo can book them again.
      const slots = await captureRows([{ table: 'casting_audition_slots', column: 'candidate_id', value: c.id }]);
      await deleteCandidate(c.id); setRows((r) => r.filter((x) => x.id !== c.id)); setPicked((p) => p.filter((x) => x !== c.id)); onChanged?.();
      pushUndo(`Removed ${c.name} from the shortlist`, async () => { await restoreCandidate(projectId, character, { ...c, character_id: characterId ?? null }, userId ?? undefined); for (const m of photoIds) await attachCandidatePhoto(projectId, c.id, m); for (const m of tapeIds) await attachCandidateTape(projectId, c.id, m); if (slots) await restoreRows(slots); loadPhotos(); loadTapes(); setRows((r) => [...r, c]); onChanged?.(); }, origin, undefined, async () => { await deleteCandidate(c.id); setRows((r) => r.filter((x) => x.id !== c.id)); setPicked((p) => p.filter((x) => x !== c.id)); onChanged?.(); });
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not remove', 'error'); }
  };

  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 }}>Candidates</div>
      {failedFor === role && <div style={{ marginBottom: 8 }}><ErrorBar message="Could not read the shortlist for this role." onRetry={() => void load()} /></div>}
      {canEdit && (imagesFailed || videosFailed) && <div style={{ marginBottom: 8 }}><ErrorBar message="Could not read the library, so its photos and videos are not offered." onRetry={() => setLibraryTry((n) => n + 1)} /></div>}
      {known && rows.length === 0 && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', marginBottom: 8 }}>No one shortlisted for this role yet.</div>}
      {rows.length > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 11, color: 'var(--fg-muted)' }}>
          <span>{compared.length < 2 ? `Tick two or three to compare them side by side.` : `${compared.length} picked.`}</span>
          <button type="button" disabled={compared.length < 2} onClick={() => setComparing(true)} style={{ ...field, cursor: compared.length < 2 ? 'default' : 'pointer', opacity: compared.length < 2 ? 0.5 : 1 }}>
            Compare {compared.length >= 2 ? compared.length : ''}
          </button>
          {picked.length > 0 && <Button type="button" onClick={() => { setPicked([]); setComparing(false); }} variant="ghost" size="sm">Clear</Button>}
        </div>
      )}
      {comparing && compared.length >= 2 && <CandidateCompare character={character} candidates={compared} photos={photos} tapes={tapes} onClose={() => setComparing(false)} />}
      {rows.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8, marginBottom: 10 }}>
          {rows.map((c) => (
            <div key={c.id} data-testid="candidate" style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, display: 'grid', gap: 6, opacity: c.status === 'passed' ? 0.6 : 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{c.name}</div>
                {rows.length > 1 && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: 11, color: 'var(--fg-muted)' }}>
                    <DiscSwitch compact hideState label={`Compare ${c.name}`} text="Compare" on={picked.includes(c.id)}
                      disabled={!picked.includes(c.id) && picked.length >= MAX_COMPARE} onChange={() => togglePick(c.id)} />
                  </span>
                )}
              </div>
              {(photos[c.id]?.length ?? 0) > 0 && (
                <div data-testid="candidate-photos" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {photos[c.id].map((ph) => (
                    <span key={ph.media_id} style={{ position: 'relative', width: 56, height: 56, borderRadius: 8, overflow: 'hidden', background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      {ph.url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={ph.url} alt={ph.title || `Photo of ${c.name}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <span style={{ fontSize: 11, color: 'var(--fg-dim)', padding: 2 }}>{ph.title || 'Photo'}</span>}
                      {canEdit && <button type="button" onClick={() => void detach(c, ph.media_id)} aria-label={`Remove photo ${ph.title || ''} from ${c.name}`} style={{ position: 'absolute', top: 0, right: 0, background: 'var(--bg)', color: 'var(--fg)', border: 'none', cursor: 'pointer', fontSize: 11, lineHeight: 1, padding: '2px 4px' }}>×</button>}
                    </span>
                  ))}
                </div>
              )}
              {canEdit && (
                <select value="" onChange={(e) => void attach(c, e.target.value)} aria-label={`Add a photo to ${c.name}`} style={field}>
                  <option value="">{library.length ? 'Add photo from library…' : imagesFailed ? 'The library could not be read' : 'No images in the library'}</option>
                  {library.filter((l) => !(photos[c.id] ?? []).some((x) => x.media_id === l.id)).map((l) => <option key={l.id} value={l.id}>{l.title || 'Untitled image'}</option>)}
                </select>
              )}
              {(tapes[c.id]?.length ?? 0) > 0 && (
                <ul data-testid="candidate-tapes" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {tapes[c.id].map((t) => (
                    <li key={t.media_id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                      <div style={{ flex: 1, minWidth: 0 }}><TapePlayer tape={t} who={c.name} /></div>
                      {canEdit && <Button type="button" onClick={() => void detachTape(c, t.media_id)} aria-label={`Remove tape ${t.title || ''} from ${c.name}`} variant="ghost" size="sm">×</Button>}
                    </li>
                  ))}
                </ul>
              )}
              {canEdit && (
                <select value="" onChange={(e) => void attachTape(c, e.target.value)} aria-label={`Add a self-tape to ${c.name}`} style={field}>
                  <option value="">{libraryTapes.length ? 'Add self-tape from library…' : videosFailed ? 'The library could not be read' : 'No videos or links in the library'}</option>
                  {libraryTapes.filter((l) => !(tapes[c.id] ?? []).some((x) => x.media_id === l.id)).map((l) => <option key={l.id} value={l.id}>{l.title || 'Untitled video'}</option>)}
                </select>
              )}
              {c.reel_url && <a href={c.reel_url} target="_blank" rel="noopener noreferrer" style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)' }}>Watch reel ↗</a>}
              {c.note && <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{c.note}</div>}
              {canEdit ? (
                <SteppedDisc compact label={`Status for ${c.name}`} value={c.status}
                  options={CANDIDATE_STATUSES.map((st) => ({ value: st, label: label(st) }))}
                  onChange={(st) => void setStatus(c, st)} />
              ) : <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{label(c.status)}</div>}
              {canEdit && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {c.user_id && onCast && <button type="button" onClick={() => onCast(c.user_id!)} style={{ ...field, cursor: 'pointer', flex: 1 }}>Cast</button>}
                  <button type="button" onClick={() => void remove(c)} aria-label={`Remove ${c.name}`} style={{ ...field, cursor: 'pointer' }}>×</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {canEdit && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Candidate name" aria-label="Candidate name" style={{ ...field, flex: '1 1 140px' }} />
          <GoogleContactPicker onPick={(g) => { setName(g.name); if (g.email) setNote((n) => n || g.email!); }} />
          <input value={reel} onChange={(e) => setReel(e.target.value)} placeholder="Reel link" aria-label="Reel link" style={{ ...field, flex: '1 1 140px' }} />
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note" aria-label="Candidate note" style={{ ...field, flex: '2 1 180px' }} />
          <Button type="button" onClick={() => void add()} disabled={busy || !name.trim()} variant="primary" size="sm">Shortlist</Button>
        </div>
      )}
      {canEdit && <TapeRequests projectId={projectId} character={character} characterId={characterId} onShortlisted={() => { void load(); onChanged?.(); }} />}
    </div>
  );
}
