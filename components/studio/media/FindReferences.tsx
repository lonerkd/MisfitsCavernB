'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Clapperboard, ExternalLink, Image as ImageIcon, Plus, Search, Video } from 'lucide-react';
import { searchReferences, type ReferenceResult } from '@/lib/references/search';
import { FILM_SEARCH_BY, FILM_SEARCH_LABEL, filmLabel, filmNotes, searchFilms, stillNotes, stillsQueries, type FilmResult, type FilmSearchBy } from '@/lib/references/films';
import { studio, type Media } from '@/lib/studio';
import { REFERENCE_KIND_LABEL } from '@/lib/references/script-brief';
import { FromYourScript, type BriefSearch } from './FromYourScript';
import { searchVideos, videoNotes, type VideoKind, type VideoResult } from '@/lib/references/videos';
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
 * Find, one surface with References in the Library (it was a pop-up until
 * 2026-12-12): the shared From your script panel leads, and what is kept
 * lands in References. Two searches, each keeping its own results so switching
 * between them loses nothing. Films: look a film up by its title, its
 * director or its cinematographer (Wikidata) and keep it in the library with
 * who made it and how it looks. From a film, Find stills searches openly
 * licensed images (Openverse) for it; a still kept from there names its film
 * and lands beside it, and Back to films returns to the same list. Images:
 * search for a mood, a look or a place directly. Added images keep their
 * creator and source in the notes, for credit.
 */
export function FindReferences({ projectId, userId, existingUrls, board, onAdded, onSeeLibrary, initialSearch }: {
  projectId: string;
  userId: string;
  existingUrls: Set<string>;
  board?: string | null;
  onAdded: (m: Media) => void;
  /** Go to References to see what was kept. */
  onSeeLibrary?: () => void;
  /** A scene search chosen on References, run once when Find opens. */
  initialSearch?: BriefSearch | null;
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

  /** One of the scene's searches, run where it belongs. Music lives in Sound, with the query in the address. */
  const briefSearch = ({ kind, query }: BriefSearch) => {
    if (kind === 'stills') { setMode('images'); void runImages([query], null); }
    else void runVideos(query, kind);
  };
  // A search chosen on References runs once, when Find opens on it.
  const ranInitial = useRef(false);
  useEffect(() => {
    if (!initialSearch || ranInitial.current) return;
    ranInitial.current = true;
    briefSearch(initialSearch);
    // briefSearch reads only the search it is given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSearch]);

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

  const keepImage = async (ref: ReferenceResult) => {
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

  const keepFilm = async (f: FilmResult) => {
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

  const keepVideo = async (v: VideoResult) => {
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
        {done ? <><Check size={12} /> In library</> : pending.has(key) ? 'Keeping…' : <><Plus size={12} /> {label}</>}
      </Button>
    );
  };

  return (
    <div>
      <FromYourScript projectId={projectId} onSearch={briefSearch} />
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
      {state === 'idle' && mode === 'images' && <p className={s.hint}>Openly licensed images from Openverse. Kept images keep their creator and source in the notes, for credit.</p>}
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
                {keepButton(f.id, f.url, () => void keepFilm(f), 'Keep')}
              </div>
            </li>
          ))}
        </ul>
      )}

      {mode === 'images' && stillsOf && (
        <div className={s.row} style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }} aria-label="Stills from a film">
          <Button variant="ghost" size="sm" onClick={() => { setMode('films'); setStillsOf(null); setResults([]); setImageState('idle'); }}><ArrowLeft size={12} /> Back to films</Button>
          <span className={s.hint}>Stills from <strong>{filmLabel(stillsOf)}</strong>. A still you keep names its film and lands beside it.</span>
          {!isKept(stillsOf.url) && keepButton(stillsOf.id, stillsOf.url, () => void keepFilm(stillsOf), 'Keep the film too')}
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
                {keepButton(ref.id, ref.url, () => void keepImage(ref), 'Keep')}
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
                    {keepButton(v.id, v.url, () => void keepVideo(v), 'Keep')}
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
