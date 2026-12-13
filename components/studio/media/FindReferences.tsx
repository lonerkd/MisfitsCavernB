'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Clapperboard, ExternalLink, Image as ImageIcon, Music, Plus, Search, Video } from 'lucide-react';
import { searchReferences, type ReferenceResult } from '@/lib/references/search';
import { FILM_SEARCH_BY, FILM_SEARCH_LABEL, filmLabel, filmNotes, searchFilms, stillNotes, stillsQueries, type FilmResult, type FilmSearchBy } from '@/lib/references/films';
import { studio, type Media } from '@/lib/studio';
import { getLatestScript } from '@/lib/supabase/audio';
import { scriptBrief, REFERENCE_KIND_LABEL, type ReferenceKind, type SceneBrief, type ScriptBrief } from '@/lib/references/script-brief';
import { searchVideos, videoNotes, type VideoKind, type VideoResult } from '@/lib/references/videos';
import { soundHref } from '@/lib/audio/links';
import { useSearchParam } from '@/lib/hooks/useSearchParam';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cx } from '../ui';
import s from '../studio.module.css';

type Mode = 'films' | 'images' | 'videos';
type SearchState = 'idle' | 'loading' | 'done' | 'error';

/** The board a film and its stills land on when no board is chosen: they belong together. */
const FILM_BOARD = 'Film references';

/**
 * Find references, a section of the Library (it was a pop-up until
 * 2026-12-12). Two searches, each keeping its own results so switching
 * between them loses nothing. Films: look a film up by its title, its
 * director or its cinematographer (Wikidata) and keep it in the library with
 * who made it and how it looks. From a film, Find stills searches openly
 * licensed images (Openverse) for it; a still kept from there names its film
 * and lands beside it, and Back to films returns to the same list. Images:
 * search for a mood, a look or a place directly. Added images keep their
 * creator and source in the notes, for credit.
 */
export function FindReferences({ projectId, userId, existingUrls, board, onAdded, onSeeLibrary }: {
  projectId: string;
  userId: string;
  existingUrls: Set<string>;
  board?: string | null;
  onAdded: (m: Media) => void;
  /** Go to References to see what was kept. */
  onSeeLibrary?: () => void;
}) {
  const [mode, setMode] = useState<Mode>('films');
  const [filmQuery, setFilmQuery] = useState('');
  const [imageQuery, setImageQuery] = useState('');
  const [by, setBy] = useState<FilmSearchBy>('title');
  const [films, setFilms] = useState<FilmResult[]>([]);
  const [results, setResults] = useState<ReferenceResult[]>([]);
  const [filmState, setFilmState] = useState<SearchState>('idle');
  const [imageState, setImageState] = useState<SearchState>('idle');
  /** The film the image results are stills of, when they came from Find stills. */
  const [stillsOf, setStillsOf] = useState<FilmResult | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [kept, setKept] = useState(0);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [videos, setVideos] = useState<VideoResult[]>([]);
  const [videoState, setVideoState] = useState<SearchState>('idle');
  const [videoKind, setVideoKind] = useState<VideoKind>('clips');
  const [videoQuery, setVideoQuery] = useState('');
  const [videoProvider, setVideoProvider] = useState<string | null>(null);
  // The script brief: the project's latest script read into scenes, each with
  // its five searches. `&scene=<n>` (the editor's scene panel links here)
  // opens on that scene.
  const sceneParam = useSearchParam('scene');
  const [brief, setBrief] = useState<ScriptBrief | null>(null);
  const [briefState, setBriefState] = useState<'loading' | 'ready' | 'none' | 'error'>('loading');
  const [briefScene, setBriefScene] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    getLatestScript(projectId)
      .then((script) => {
        if (!live) return;
        const read = script?.content?.trim() ? scriptBrief(script.content) : null;
        if (!read || read.scenes.length === 0) { setBriefState('none'); return; }
        setBrief(read);
        setBriefState('ready');
        const wanted = Number(sceneParam);
        setBriefScene(read.scenes.some((sc) => sc.number === wanted) ? wanted : read.scenes[0].number);
      })
      .catch(() => { if (live) setBriefState('error'); });
    return () => { live = false; };
    // sceneParam is read once, when the brief lands; changing it later is the picker's job.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);
  const scene: SceneBrief | null = brief?.scenes.find((sc) => sc.number === briefScene) ?? brief?.scenes[0] ?? null;
  const [error, setError] = useState<string | null>(null);

  const runFilms = async (q: string) => {
    if (!q.trim()) return;
    setFilmState('loading');
    setError(null);
    try {
      const res = await searchFilms(q, by);
      setFilms(res.films);
      setFilmState(res.unavailable ? 'error' : 'done');
    } catch {
      setFilmState('error');
    }
  };

  /** Runs each search in turn until one finds something; the box shows the one that did. */
  const runImages = async (queries: string[], film: FilmResult | null) => {
    const qs = queries.map((q) => q.trim()).filter(Boolean);
    if (!qs.length) return;
    setStillsOf(film);
    setImageState('loading');
    setError(null);
    try {
      let found: ReferenceResult[] = [];
      for (const q of qs) {
        const answer = await searchReferences(q, 1);
        if (answer.unavailable) { setImageState('error'); return; }
        found = answer.results;
        if (found.length) { setImageQuery(q); break; }
      }
      setResults(found);
      setImageState('done');
    } catch {
      setImageState('error');
    }
  };

  const runVideos = async (q: string, kind: VideoKind) => {
    if (!q.trim()) return;
    setVideoKind(kind);
    setVideoQuery(q);
    setMode('videos');
    setVideoState('loading');
    setError(null);
    const answer = await searchVideos(q, kind);
    setVideos(answer.results);
    setVideoProvider(answer.provider === 'youtube' ? 'YouTube' : answer.provider === 'archive' ? 'Internet Archive' : null);
    setVideoState(answer.unavailable ? 'error' : 'done');
  };

  /** One of the scene's five searches, run where it belongs. Music lives in Sound, with the query in the address. */
  const briefSearch = (kind: ReferenceKind) => {
    if (!scene) return;
    if (kind === 'stills') { setMode('images'); void runImages([scene.queries.stills], null); }
    else if (kind !== 'music') void runVideos(scene.queries[kind], kind);
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'films') void runFilms(filmQuery);
    else if (mode === 'videos') void runVideos(videoQuery, videoKind);
    else void runImages([imageQuery], null);
  };

  const findStills = (f: FilmResult) => {
    const qs = stillsQueries(f);
    setMode('images');
    setImageQuery(qs[0]);
    void runImages(qs, f);
  };

  const mark = (key: string, on: boolean) => setPending((p) => { const n = new Set(p); if (on) n.add(key); else n.delete(key); return n; });

  const addImage = async (ref: ReferenceResult) => {
    mark(ref.id, true);
    setError(null);
    try {
      const m = await studio.addLink(projectId, userId, { url: ref.url, title: ref.title, board: board ?? (stillsOf ? FILM_BOARD : null) });
      onAdded(await studio.updateMedia(m.id, { notes: stillNotes(ref, stillsOf) }));
      setAdded((a) => new Set(a).add(ref.url));
      setKept((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add');
    } finally {
      mark(ref.id, false);
    }
  };

  const addFilm = async (f: FilmResult) => {
    mark(f.id, true);
    setError(null);
    try {
      const m = await studio.addLink(projectId, userId, { url: f.url, title: filmLabel(f), board: board ?? FILM_BOARD });
      onAdded(await studio.updateMedia(m.id, { notes: filmNotes(f) }));
      setAdded((a) => new Set(a).add(f.url));
      setKept((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add');
    } finally {
      mark(f.id, false);
    }
  };

  const addVideo = async (v: VideoResult) => {
    mark(v.id, true);
    setError(null);
    try {
      const m = await studio.addLink(projectId, userId, { url: v.url, title: v.title, board: board ?? (videoKind === 'films' ? FILM_BOARD : null) });
      onAdded(await studio.updateMedia(m.id, { notes: videoNotes(v, videoKind) }));
      setAdded((a) => new Set(a).add(v.url));
      setKept((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add');
    } finally {
      mark(v.id, false);
    }
  };

  const isKept = (url: string) => added.has(url) || existingUrls.has(url);
  const state = mode === 'films' ? filmState : mode === 'videos' ? videoState : imageState;
  const query = mode === 'films' ? filmQuery : mode === 'videos' ? videoQuery : imageQuery;
  const placeholder = mode === 'videos'
    ? 'A look in motion: "neon night street", "dark corridor"'
    : mode === 'images'
    ? 'A mood, a look, a place: "neon noir", "golden hour rooftop"'
    : by === 'title' ? 'A film: "Blade Runner 2049"' : by === 'director' ? 'A director: "Denis Villeneuve"' : 'A cinematographer: "Roger Deakins"';

  const keepButton = (key: string, url: string, onKeep: () => void, label: string) => {
    const done = isKept(url);
    return (
      <Button variant={done ? 'quiet' : 'primary'} size="sm" disabled={done || pending.has(key)} onClick={onKeep}>
        {done ? <><Check size={12} /> In library</> : pending.has(key) ? 'Adding…' : <><Plus size={12} /> {label}</>}
      </Button>
    );
  };

  return (
    <div>
      {/* From your script: the scene in view, its mood, place and people, and the five searches they make.
          The exact words are on show — derived terms only, never dialogue or names. */}
      <section aria-label="From your script" className={s.card} style={{ cursor: 'default', padding: 16, marginBottom: 16 }}>
        <div className={s.cardTitle} style={{ marginBottom: 6 }}>From your script</div>
        {briefState === 'loading' && <p className={s.hint}>Reading your script…</p>}
        {briefState === 'none' && <p className={s.hint}>No script with scenes yet. Once there is one, each scene brings its own searches for music, stills, clips, films and music videos.</p>}
        {briefState === 'error' && <p className={s.hint}>Your script could not be read just now. The searches below still work by hand.</p>}
        {briefState === 'ready' && brief && scene && (
          <>
            <p className={s.hint} style={{ marginBottom: 10 }}>
              {brief.scenes.length} scenes · mostly {brief.topMood}
              {brief.locations[0] ? ` · ${brief.locations[0].name} ×${brief.locations[0].scenes}` : ''}
              {brief.characters.length ? ` · ${brief.characters.slice(0, 4).map((c) => c.name).join(', ')}` : ''}
            </p>
            <div className={s.row} style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <Select size="sm" aria-label="Scene" value={String(scene.number)} onChange={(e) => setBriefScene(Number(e.target.value))} style={{ flex: '1 1 260px' }}>
                {brief.scenes.map((sc) => (
                  <option key={sc.number} value={sc.number}>{sc.number} · {sc.heading} · {sc.mood}</option>
                ))}
              </Select>
            </div>
            <p className={s.hint} style={{ marginBottom: 10 }}>
              <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: scene.moodColor, marginRight: 6 }} />
              {scene.mood}{scene.location ? ` · ${scene.location}` : ''}{scene.timeOfDay ? ` · ${scene.timeOfDay}` : ''}
              {scene.characters.length ? ` · ${scene.characters.join(', ')}` : ' · nobody speaks'}
            </p>
            <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Searches for this scene">
              <Link href={`${soundHref('search')}&q=${encodeURIComponent(scene.queries.music)}`} title={scene.queries.music}
                className={s.hint} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 12px', borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.14)', color: 'var(--fg)', textDecoration: 'none' }}>
                <Music size={12} aria-hidden /> {REFERENCE_KIND_LABEL.music}
              </Link>
              {(['stills', 'clips', 'films', 'music-videos'] as const).map((kind) => (
                <Button key={kind} variant="quiet" size="sm" title={scene.queries[kind]} onClick={() => briefSearch(kind)}>
                  {kind === 'stills' ? <ImageIcon size={12} aria-hidden /> : <Video size={12} aria-hidden />} {REFERENCE_KIND_LABEL[kind]}
                </Button>
              ))}
            </div>
            <p className={s.hint} style={{ marginTop: 8 }}>
              Searches run on derived words only — mood, place, time, how many people speak — shown on each button. Dialogue and names never leave the page.
            </p>
          </>
        )}
      </section>
      <div className={s.row} style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 12 }}>
        <SegmentedControl<Mode>
          label="What to search"
          layoutId="find-references-mode"
          value={mode}
          onChange={(m) => { setMode(m); setError(null); }}
          options={[
            { value: 'films', label: <><Clapperboard size={12} aria-hidden /> Films</> },
            { value: 'images', label: <><ImageIcon size={12} aria-hidden /> Images</> },
            { value: 'videos', label: <><Video size={12} aria-hidden /> Clips &amp; videos</> },
          ]}
        />
        {kept > 0 && (
          <span className={s.hint} role="status">
            {kept} kept this time{onSeeLibrary && <>{' · '}<Button variant="ghost" size="sm" onClick={onSeeLibrary}>See them in References</Button></>}
          </span>
        )}
      </div>

      <form onSubmit={search} className={s.row} style={{ marginBottom: 18, flexWrap: 'wrap' }} role="search" aria-label="Find references">
        {mode === 'films' && (
          <Select size="sm" aria-label="Search films by" value={by} onChange={(e) => setBy(e.target.value as FilmSearchBy)} style={{ width: 'auto' }}>
            {FILM_SEARCH_BY.map((b) => <option key={b} value={b}>{FILM_SEARCH_LABEL[b]}</option>)}
          </Select>
        )}
        {mode === 'videos' && (
          <Select size="sm" aria-label="What kind of video" value={videoKind} onChange={(e) => setVideoKind(e.target.value as VideoKind)} style={{ width: 'auto' }}>
            <option value="clips">Clips</option>
            <option value="films">Films</option>
            <option value="music-videos">Music videos</option>
          </Select>
        )}
        <Input
          size="sm"
          id="find-refs"
          aria-label={mode === 'films' ? 'Search films' : mode === 'videos' ? 'Search clips and videos' : 'Search images'}
          icon={<Search size={14} />}
          data-autofocus
          autoFocus
          placeholder={placeholder}
          value={query}
          onChange={(e) => (mode === 'films' ? setFilmQuery(e.target.value) : mode === 'videos' ? setVideoQuery(e.target.value) : setImageQuery(e.target.value))}
          style={{ flex: '1 1 220px' }}
        />
        <Button type="submit" size="sm" disabled={!query.trim() || state === 'loading'}>{state === 'loading' ? 'Searching…' : 'Search'}</Button>
      </form>

      {error && <p className={cx(s.hint, s.queueError)} role="alert" style={{ marginBottom: 12 }}>{error}</p>}
      {state === 'idle' && mode === 'images' && <p className={s.hint}>Openly licensed images from Openverse. Added images keep their creator and source in the notes, for credit.</p>}
      {state === 'idle' && mode === 'films' && <p className={s.hint}>Look a film up by its title, its director or its cinematographer (open data from Wikidata). Keep it in the library with who made it and how it looks, then find stills from it.</p>}
      {state === 'idle' && mode === 'videos' && <p className={s.hint}>Clips, films and music videos from the Internet Archive&rsquo;s open collections{videoProvider ? ` (last search: ${videoProvider})` : ''}. Kept videos land in References as links with their source.</p>}
      {state === 'error' && <p className={s.hint}>Search is unavailable right now. Try again shortly.</p>}
      {state === 'done' && ((mode === 'films' && films.length === 0) || (mode === 'images' && results.length === 0) || (mode === 'videos' && videos.length === 0)) && <p className={s.hint}>Nothing found. Try different words{mode === 'films' ? ' or another way to search' : ''}.</p>}

      {mode === 'films' && filmState === 'done' && films.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }} aria-label="Films found">
          {films.map((f) => (
            <li key={f.id} className={s.card} style={{ cursor: 'default', display: 'flex', gap: 12, alignItems: 'flex-start', padding: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                <div className={s.cardTitle}>{filmLabel(f)}</div>
                <div className={s.hint}>
                  {[f.directors.length ? `Dir. ${f.directors.slice(0, 2).join(', ')}` : '', f.cinematographers.length ? `DP ${f.cinematographers.slice(0, 2).join(', ')}` : ''].filter(Boolean).join(' · ') || 'No credits on file'}
                </div>
                {f.genres.length > 0 && <div className={s.hint}>{f.genres.slice(0, 3).join(', ')}</div>}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Button variant="quiet" size="sm" onClick={() => findStills(f)}><ImageIcon size={12} /> Find stills</Button>
                {keepButton(f.id, f.url, () => void addFilm(f), 'Keep')}
              </div>
            </li>
          ))}
        </ul>
      )}

      {mode === 'images' && stillsOf && (
        <div className={s.row} style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }} aria-label="Stills from a film">
          <Button variant="ghost" size="sm" onClick={() => { setMode('films'); setStillsOf(null); setResults([]); setImageState('idle'); }}><ArrowLeft size={12} /> Back to films</Button>
          <span className={s.hint}>Stills from <strong>{filmLabel(stillsOf)}</strong>. A still you add names its film and lands beside it.</span>
          {!isKept(stillsOf.url) && keepButton(stillsOf.id, stillsOf.url, () => void addFilm(stillsOf), 'Keep the film too')}
        </div>
      )}

      {mode === 'images' && imageState === 'done' && results.length > 0 && (
        <div className={s.grid}>
          {results.map((ref) => (
            <div key={ref.id} className={s.card} style={{ cursor: 'default' }}>
              <div className={s.thumb}>
                {/* eslint-disable-next-line @next/next/no-img-element -- search-result thumbnails from third-party hosts */}
                <img src={ref.thumbnail} alt={ref.title} loading="lazy" referrerPolicy="no-referrer" />
              </div>
              <div className={s.cardBody}>
                <div className={s.cardTitle} title={ref.title}>{ref.title}</div>
                <div className={s.hint} style={{ fontSize: 11 }}>{[ref.creator, ref.source].filter(Boolean).join(' · ')}</div>
                {keepButton(ref.id, ref.url, () => void addImage(ref), 'Add')}
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'videos' && videoState === 'done' && videos.length > 0 && (
        <>
          {videoProvider && <p className={s.hint} style={{ marginBottom: 10 }}>{REFERENCE_KIND_LABEL[videoKind]} from {videoProvider} for “{videoQuery}”.</p>}
          <div className={s.grid}>
            {videos.map((v) => (
              <div key={v.id} className={s.card} style={{ cursor: 'default' }}>
                <div className={s.thumb}>
                  {v.thumbnail
                    // eslint-disable-next-line @next/next/no-img-element -- search-result thumbnails from third-party hosts
                    ? <img src={v.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    : <Video size={20} aria-hidden />}
                </div>
                <div className={s.cardBody}>
                  <div className={s.cardTitle} title={v.title}>{v.title}</div>
                  <div className={s.hint} style={{ fontSize: 11 }}>{[v.creator, v.year, v.source].filter(Boolean).join(' · ')}</div>
                  <div className={s.row} style={{ gap: 6, flexWrap: 'wrap' }}>
                    {keepButton(v.id, v.url, () => void addVideo(v), 'Keep')}
                    <Button variant="ghost" size="sm" onClick={() => window.open(v.url, '_blank', 'noopener,noreferrer')}>
                      <ExternalLink size={12} aria-hidden /> Watch
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
