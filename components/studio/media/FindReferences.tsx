'use client';

import React, { useState } from 'react';
import { ArrowLeft, Check, Clapperboard, Image as ImageIcon, Plus, Search } from 'lucide-react';
import { searchReferences, type ReferenceResult } from '@/lib/references/search';
import { FILM_SEARCH_BY, FILM_SEARCH_LABEL, filmLabel, filmNotes, searchFilms, stillNotes, stillsQueries, type FilmResult, type FilmSearchBy } from '@/lib/references/films';
import { studio, type Media } from '@/lib/studio';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cx } from '../ui';
import s from '../studio.module.css';

type Mode = 'films' | 'images';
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
        found = (await searchReferences(q, 1)).results;
        if (found.length) { setImageQuery(q); break; }
      }
      setResults(found);
      setImageState('done');
    } catch {
      setImageState('error');
    }
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'films') void runFilms(filmQuery);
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

  const isKept = (url: string) => added.has(url) || existingUrls.has(url);
  const state = mode === 'films' ? filmState : imageState;
  const query = mode === 'films' ? filmQuery : imageQuery;
  const placeholder = mode === 'images'
    ? 'A mood, a look, a place: "neon noir", "golden hour rooftop"'
    : by === 'title' ? 'A film: "Blade Runner 2049"' : by === 'director' ? 'A director: "Denis Villeneuve"' : 'A cinematographer: "Roger Deakins"';

  const keepButton = (key: string, url: string, onKeep: () => void, label: string) => {
    const done = isKept(url);
    return (
      <Button variant={done ? 'quiet' : 'primary'} size="sm" disabled={done || pending.has(key)} onClick={onKeep}>
        {done ? <><Check size={11} /> In library</> : pending.has(key) ? 'Adding…' : <><Plus size={11} /> {label}</>}
      </Button>
    );
  };

  return (
    <div>
      <div className={s.row} style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 12 }}>
        <SegmentedControl<Mode>
          label="What to search"
          layoutId="find-references-mode"
          value={mode}
          onChange={(m) => { setMode(m); setError(null); }}
          options={[
            { value: 'films', label: <><Clapperboard size={12} aria-hidden /> Films</> },
            { value: 'images', label: <><ImageIcon size={12} aria-hidden /> Images</> },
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
        <Input
          size="sm"
          id="find-refs"
          aria-label={mode === 'films' ? 'Search films' : 'Search images'}
          icon={<Search size={14} />}
          data-autofocus
          autoFocus
          placeholder={placeholder}
          value={query}
          onChange={(e) => (mode === 'films' ? setFilmQuery(e.target.value) : setImageQuery(e.target.value))}
          style={{ flex: '1 1 220px' }}
        />
        <Button type="submit" size="sm" disabled={!query.trim() || state === 'loading'}>{state === 'loading' ? 'Searching…' : 'Search'}</Button>
      </form>

      {error && <p className={cx(s.hint, s.queueError)} role="alert" style={{ marginBottom: 12 }}>{error}</p>}
      {state === 'idle' && mode === 'images' && <p className={s.hint}>Openly licensed images from Openverse. Added images keep their creator and source in the notes, for credit.</p>}
      {state === 'idle' && mode === 'films' && <p className={s.hint}>Look a film up by its title, its director or its cinematographer (open data from Wikidata). Keep it in the library with who made it and how it looks, then find stills from it.</p>}
      {state === 'error' && <p className={s.hint}>Search is unavailable right now. Try again shortly.</p>}
      {state === 'done' && ((mode === 'films' && films.length === 0) || (mode === 'images' && results.length === 0)) && <p className={s.hint}>Nothing found. Try different words{mode === 'films' ? ' or another way to search' : ''}.</p>}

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
                <Button variant="quiet" size="sm" onClick={() => findStills(f)}><ImageIcon size={11} /> Find stills</Button>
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
    </div>
  );
}
