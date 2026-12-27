'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BookmarkPlus, Mic2, Music, Pause, Play, Square } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { ScrollingTitle } from '@/components/ui/ScrollingTitle';
import { SpotifyPreview } from '@/components/audio/SpotifyPreview';
import { useUiPrefs } from '@/lib/os/uiPrefs';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { soundHref } from '@/lib/audio/links';
import { sceneMood } from '@/lib/spotify/moods';
import { searchSpotify } from '@/lib/spotify/search';
import { TrackTagger } from '@/components/audio/TrackTagger';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { isScriptId } from '@/lib/scriptos/script-shared';
import { addBookmark, loadBookmarks, removeBookmark, type ReadBookmark } from '@/lib/scriptos/read-bookmarks';
import { Button } from '@/components/ui/Button';
import { addAnnotation } from '@/lib/supabase/annotations';
import { AUDIO_ROLES, addAudioRef, listAudioRefs, tagAudioRef, type AudioRole } from '@/lib/supabase/audio';

interface Track { id: string; uri: string; name: string; artist: string }

export interface SoundPanelProps {
  /** The table read (browser voices): the page owns its engine; this panel is its remote control. */
  tableRead: { supported: boolean; playing: boolean; lineIdx: number | null; totalLines: number; sceneStartLine: number | null; start: (fromLine: number, opts?: { loop?: boolean }) => void; looping?: boolean; pause: () => void; resume: () => void; stop: () => void };
  sceneLabel: string | null;
  /** The current scene's action and dialogue (no heading) and its time of day, which give it its mood. */
  sceneBody: string;
  timeOfDay: string;
  projectId: string | null;
  userId: string | null;
  /** The current scene's own id (its row), so a track can be tagged to it; null when it is not saved yet. */
  sceneId: string | null;
  refs: Array<{ id: string; title?: string | null; name?: string; uri?: string; reference_type?: string | null; for_scene?: string | null; role?: string | null; tags?: string[] | null }>;
  onRefsChanged: (refs: Array<Record<string, unknown>>) => void;
  playRef: (ref: SoundPanelProps['refs'][number]) => void;
  /** Tagging a track to a scene is for the project's owner and writers (the database says the same); others read the tags. Default true. */
  canTag?: boolean;
  /** The script on the page: its table-read bookmarks are kept with it. Without a stored script there are none. */
  scriptId?: string | null;
}

const heading = (icon: React.ReactNode, text: string) => (
  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-strong)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>{icon} {text}</div>
);
const round = { flexShrink: 0, width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'var(--accent)', color: 'var(--on-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' } as const;
const ghost = { minHeight: 44, padding: '0 12px', borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.14)', background: 'transparent', color: 'var(--fg)', fontSize: 13, cursor: 'pointer' } as const;

/** The inline editor for one saved track: which role it plays, whether it is for this scene, and its tags. */
/**
 * The sound desk in ScriptOS: everything about how this script sounds, in one place. The table read (the browser reads the script
 * in a voice per character), the music for the scene in view (its mood, suggestions, save to the project, what is playing now),
 * and the project's saved tracks. The table read used to be a floating control in the writing area; it lives here now.
 */
const noSubscribe = () => () => {};
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function SoundPanel(p: SoundPanelProps) {
  const canTag = p.canTag ?? true;
  const { toast } = useToast();
  // iOS plays speech through the ringer channel: the side switch silences the table read. Only said where it applies.
  const ios = useSyncExternalStore(noSubscribe, isIos, () => false);
  const spotify = useSpotify();
  const mood = sceneMood(p.sceneBody, p.timeOfDay);
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [error, setError] = useState('');
  const [tagging, setTagging] = useState<string | null>(null);

  const { isAuthenticated } = spotify;
  const [ownQuery, setOwnQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const query = submittedQuery.trim() || mood.query;
  // De-duplication: a suggestion already saved to the project is not a
  // suggestion, and Spotify's own repeats collapse to one row.
  const savedUris = new Set(p.refs.map((r) => r.uri).filter(Boolean));
  const suggestions = (tracks ?? []).filter((t, i, all) => !savedUris.has(t.uri) && all.findIndex((x) => x.uri === t.uri) === i);
  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    const timer = setTimeout(() => {
      searchSpotify<{ id: string; uri: string; name: string; artists?: Array<{ name: string }> }>(query, 'track')
        .then((items) => { if (alive) { setTracks(items.map((t) => ({ id: t.id, uri: t.uri, name: t.name, artist: t.artists?.[0]?.name ?? '' }))); setError(''); } })
        .catch((e: unknown) => { if (alive) { setTracks([]); setError(e instanceof Error ? e.message : 'Could not search Spotify. Check your connection, then try again.'); } });
    }, 400);
    return () => { alive = false; clearTimeout(timer); };
  }, [isAuthenticated, query]);

  const save = async (t: Track) => {
    if (!p.projectId) { toast('Open this script from a project to save tracks to it', 'info'); return; }
    try {
      await addAudioRef({ projectId: p.projectId, userId: p.userId, type: 'spotify', uri: t.uri, title: `${t.name} — ${t.artist}`, description: `${mood.mood}${p.sceneLabel ? ` · ${p.sceneLabel}` : ''}` });
      p.onRefsChanged(await listAudioRefs(p.projectId));
      toast('Saved to the project', 'success');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save the track. Try again.', 'error'); }
  };

  const retag = async (id: string, t: { sceneId: string | null; role: AudioRole | null; tags: string[] }) => {
    try {
      await tagAudioRef(id, t);
      if (p.projectId) p.onRefsChanged(await listAudioRefs(p.projectId));
      toast('Tags saved', 'success');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save the tags. Try again.', 'error'); throw e; }
  };
  // The song playing right now, saved to the project and tagged to the scene in view in one tap (a temp score until you say otherwise).
  const tagPlaying = async () => {
    const cur = spotify.currentTrack;
    if (!cur || !p.projectId || !p.sceneId) return;
    const uri = (cur as { uri?: string }).uri;
    if (!uri) { toast('This song has no link, so it cannot be tagged. Save it from Spotify first.', 'error'); return; }
    try {
      const existing = p.refs.find((r) => r.uri === uri);
      // A track has one scene: tagging it here moves it off another, and the person is told so.
      const moved = !!existing && !!existing.for_scene && existing.for_scene !== p.sceneId;
      if (existing) await tagAudioRef(existing.id, { sceneId: p.sceneId, role: (existing.role as AudioRole | null) ?? 'temp', tags: existing.tags ?? [] });
      else await addAudioRef({ projectId: p.projectId, userId: p.userId, type: 'spotify', uri, title: `${cur.name} — ${cur.artists?.[0]?.name ?? ''}`, description: mood.mood, sceneId: p.sceneId, role: 'temp', tags: [] });
      p.onRefsChanged(await listAudioRefs(p.projectId));
      toast(moved ? `Moved to ${p.sceneLabel ?? 'this scene'} (it was tagged to another scene)` : `Tagged to ${p.sceneLabel ?? 'this scene'}`, 'success');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not tag the song. Try again.', 'error'); }
  };

  const tr = p.tableRead;
  const { prefs, save: savePrefs } = useUiPrefs();
  const rate = prefs.read_rate ?? 1;
  const [noteText, setNoteText] = useState('');
  const [noteLine, setNoteLine] = useState<number | null>(null); // the line being read when the writer began a note
  const [marks, setMarks] = useState<ReadBookmark[]>([]);
  const stored = isScriptId(p.scriptId) ? p.scriptId : null;
  useEffect(() => {
    let alive = true;
    if (!stored) return;
    loadBookmarks(stored).then((m) => { if (alive) setMarks(m); }).catch(() => { if (alive) setMarks([]); });
    return () => { alive = false; };
  }, [stored]);
  const markFailed = (err: unknown) => toast(err instanceof Error && err.message ? err.message : 'Couldn’t save the bookmark. Try again.', 'error');
  const reading = tr.lineIdx != null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <section aria-label="Table read">
        {heading(<Mic2 size={14} />, 'Table read')}
        <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--fg-muted)', lineHeight: 1.4 }}>
          {!tr.supported ? 'This browser cannot read aloud.' : reading ? `Reading line ${(tr.lineIdx ?? 0) + 1} of ${tr.totalLines}.` : 'The browser reads the script aloud, a voice per character, and times each scene.'}
        </p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" aria-label={tr.playing ? 'Pause table read' : 'Play table read'} disabled={!tr.supported} style={round}
            onClick={() => (tr.playing ? tr.pause() : reading ? tr.resume() : tr.start(0))}>{tr.playing ? <Pause size={16} /> : <Play size={16} />}</button>
          {reading && <button type="button" aria-label="Stop table read" style={{ ...round, background: 'transparent', color: 'var(--fg)', border: '1px solid rgba(var(--ink-rgb), 0.2)' }} onClick={tr.stop}><Square size={16} /></button>}
          {tr.sceneStartLine != null && <button type="button" style={ghost} disabled={!tr.supported} onClick={() => tr.start(tr.sceneStartLine!)}>From this scene</button>}
          {tr.sceneStartLine != null && <Button type="button" size="sm" variant="quiet" disabled={!tr.supported} aria-pressed={!!tr.looping} onClick={() => (tr.looping ? tr.stop() : tr.start(tr.sceneStartLine!, { loop: true }))}>{tr.looping ? 'Stop looping' : 'Loop this scene'}</Button>}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: 'var(--fg-muted)' }}>
          Speed
          <Select aria-label="Table read speed" size="sm" value={String(rate)} disabled={!tr.supported}
            onChange={(e) => { savePrefs({ read_rate: Number(e.target.value) }).catch((err: unknown) => toast(err instanceof Error ? err.message : 'Couldn’t save the speed. Try again.', 'error')); }}>
            {[0.75, 1, 1.25, 1.5].map((r) => <option key={r} value={String(r)}>{r === 1 ? 'Normal' : `${r}×`}</option>)}
          </Select>
          {rate !== 1 && <span>Saved times are scaled to normal speed.</span>}
        </label>
        {p.scriptId && p.projectId && (reading || noteLine != null) && (
          <form style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              const text = noteText.trim();
              if (!text || noteLine == null || !p.scriptId) return;
              addAnnotation({ scriptId: p.scriptId, lineIndex: noteLine, type: 'note', text })
                .then(() => { setNoteText(''); setNoteLine(null); toast('Note added to the script', 'success'); })
                .catch((err: unknown) => toast(err instanceof Error ? err.message : 'Couldn’t save the note. Try again.', 'error'));
            }}>
            <Input aria-label="Note on the line being read" size="sm" style={{ flex: 1, minWidth: 0 }} value={noteText} maxLength={2000} placeholder="Note on this line"
              onFocus={() => { if (noteLine == null) setNoteLine(tr.lineIdx ?? tr.sceneStartLine ?? 0); if (tr.playing) tr.pause(); }}
              onChange={(e) => setNoteText(e.target.value)} />
            <Button type="submit" size="sm" variant="quiet" disabled={!noteText.trim()}>Add note</Button>
          </form>
        )}
        {stored && (
          <div style={{ marginTop: 10 }}>
            <Button type="button" size="sm" variant="quiet" leftIcon={<BookmarkPlus aria-hidden />} disabled={tr.sceneStartLine == null}
              onClick={() => { addBookmark(stored, { line: tr.sceneStartLine!, label: p.sceneLabel ?? `Line ${tr.sceneStartLine! + 1}` }).then(setMarks).catch(markFailed); }}>
              Bookmark this scene
            </Button>
            {marks.length > 0 && (
              <ul aria-label="Table read bookmarks" style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {marks.map((m) => (
                  <li key={m.line} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                    <span style={{ flex: 1, minWidth: 0, color: 'var(--fg)' }}>{m.label}</span>
                    <Button type="button" size="sm" variant="quiet" disabled={!tr.supported} aria-label={`Read from ${m.label}`} onClick={() => tr.start(m.line)}>Read from here</Button>
                    <Button type="button" size="sm" variant="quiet" aria-label={`Remove the bookmark ${m.label}`} onClick={() => { removeBookmark(stored, m.line).then(setMarks).catch(markFailed); }}>Remove</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {ios && (
          <p role="note" style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--fg-muted)', lineHeight: 1.4 }}>
            Hearing nothing on iPhone? The table read follows the side switch: it stays silent unless the phone is out of silent mode (switch up, no orange) and the volume is up.
          </p>
        )}
      </section>

      <section aria-label="Music for this scene">
        {heading(<Music size={14} />, 'Music for this scene')}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 12, color: 'var(--fg-muted)' }}>
          <span aria-hidden style={{ width: 10, height: 10, borderRadius: '50%', background: mood.color }} />
          <span>{p.sceneLabel ?? 'No scene yet'} reads as <strong style={{ color: 'var(--fg)' }}>{mood.mood}</strong></span>
        </div>
        {spotify.currentTrack && (
          <div style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.08)', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button type="button" aria-label={spotify.isPlaying ? 'Pause music' : 'Play music'} style={round} onClick={spotify.togglePlay}>{spotify.isPlaying ? <Pause size={16} /> : <Play size={16} />}</button>
              <div style={{ minWidth: 0, flex: 1 }}>
                <ScrollingTitle text={spotify.currentTrack.name} style={{ fontSize: 13 }} />
                <div style={{ fontSize: 11, color: 'var(--fg-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{spotify.currentTrack.artists?.map((a) => a.name).join(', ')}</div>
              </div>
            </div>
            {spotify.durationMs > 0 && (
              <input type="range" aria-label="Position in the song" min={0} max={spotify.durationMs} step={1000} value={Math.min(spotify.progressMs, spotify.durationMs)}
                onChange={(e) => spotify.seek(Number(e.target.value))} style={{ width: '100%', marginTop: 6 }} />
            )}
            {canTag && p.sceneId && p.projectId && (
              <button type="button" style={{ ...ghost, marginTop: 6, width: '100%' }} onClick={() => void tagPlaying()}>Tag this song to {p.sceneLabel ?? 'this scene'}</button>
            )}
            {spotify.elsewhere && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontSize: 11, color: 'var(--fg-muted)' }}>
                <span style={{ flex: 1, minWidth: 0 }}>Playing on {spotify.elsewhere.name}. These controls drive it.</span>
                <button type="button" style={{ ...ghost, minHeight: 44 }} onClick={() => { void spotify.playHere().then((ok) => { if (!ok) toast('Could not move the music here: open the Cavern player first', 'error'); }); }}>Play here</button>
              </div>
            )}
          </div>
        )}
        {isAuthenticated && (
          <form style={{ display: 'flex', gap: 8, marginBottom: 10 }} onSubmit={(e) => { e.preventDefault(); setSubmittedQuery(ownQuery); }}>
            <Input aria-label="Search Spotify your way" placeholder={`Your own search — mood says ${mood.mood.toLowerCase()}`}
              value={ownQuery} onChange={(e) => setOwnQuery(e.target.value)} style={{ flex: 1 }} />
            <Button type="submit" variant="quiet" size="sm">Search</Button>
            {submittedQuery && <Button type="button" variant="ghost" size="sm" onClick={() => { setSubmittedQuery(''); setOwnQuery(''); }}>Mood</Button>}
          </form>
        )}
        {!isAuthenticated ? (
          <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>Connect Spotify to get music for each scene. <Link href={soundHref('search')} style={{ color: 'var(--accent)' }}>Connect in Sound</Link></p>
        ) : tracks === null ? <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>Looking for {submittedQuery ? `“${submittedQuery}”` : `${mood.mood.toLowerCase()} music`}…</p>
          : error ? <p role="alert" style={{ margin: 0, fontSize: 12, color: 'var(--danger)' }}>{error}</p>
          : suggestions.length === 0 ? <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>{tracks.length > 0 ? 'Everything found is already saved to this project.' : submittedQuery ? `Nothing found for “${submittedQuery}”.` : 'Nothing found for this mood.'}</p>
          : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {suggestions.map((t) => (
                <li key={t.id}>
                  <SpotifyPreview id={t.id} label={t.name}>{(previewButton, previewFrame) => (<>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button type="button" aria-label={`Play ${t.name}`} style={{ ...round, width: 44, height: 44 }} onClick={() => { void spotify.playUri(t.uri); }}><Play size={16} /></button>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--fg-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.artist}</div>
                      </div>
                      {previewButton}
                      <button type="button" aria-label={`Save ${t.name} to the project`} style={{ ...ghost, minWidth: 44, padding: 0 }} onClick={() => void save(t)}><BookmarkPlus size={16} /></button>
                    </div>
                    {previewFrame}
                  </>)}</SpotifyPreview>
                </li>
              ))}
            </ul>
          )}
      </section>

      <section aria-label="Saved tracks">
        {heading(<Music size={14} />, 'Saved to this project')}
        <p style={{ margin: '0 0 8px', fontSize: 12 }}><Link href={soundHref('scenes')} style={{ color: 'var(--accent)' }}>Open in Sound</Link></p>
        {p.refs.length === 0 ? <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-dim)', fontStyle: 'italic' }}>Nothing saved yet. Save a suggestion above, or link tracks from Sound.</p> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[...p.refs].sort((a, b) => Number(!!p.sceneId && b.for_scene === p.sceneId) - Number(!!p.sceneId && a.for_scene === p.sceneId)).map((ref) => {
              const here = !!p.sceneId && ref.for_scene === p.sceneId;
              return (
                <li key={ref.id}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button type="button" aria-label={`Play ${ref.title || ref.name || 'track'}`} style={round} onClick={() => p.playRef(ref)}><Play size={16} /></button>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ref.title || ref.name || ref.uri || 'Untitled track'}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2, fontSize: 11, color: 'var(--fg-muted)' }}>
                        <span>{ref.reference_type === 'spotify' ? 'Spotify' : ref.reference_type === 'custom_upload' ? 'Upload' : ref.reference_type === 'catalogue' ? 'Song page' : ref.reference_type || 'audio'}</span>
                        {here && <span style={{ color: 'var(--accent)' }}>· this scene</span>}
                        {ref.role && <span>· {AUDIO_ROLES[ref.role as AudioRole] ?? ref.role}</span>}
                        {(ref.tags ?? []).map((t) => <span key={t} style={{ padding: '0 6px', borderRadius: 4, border: '1px solid rgba(var(--ink-rgb), 0.14)' }}>{t}</span>)}
                      </div>
                    </div>
                    {canTag && <button type="button" aria-label={`Tag ${ref.title || ref.name || 'track'}`} style={{ ...ghost, padding: '0 12px' }} onClick={() => setTagging(tagging === ref.id ? null : ref.id)}>Tag</button>}
                  </div>
                  {canTag && tagging === ref.id && <TrackTagger track={ref} sceneId={p.sceneId} onSave={(t) => retag(ref.id, t)} onClose={() => setTagging(null)} />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
