'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Check, Clapperboard, ExternalLink, Image as ImageIcon, Library, Palette, Plus, Search, Video } from 'lucide-react';
import { searchReferences, type ReferenceResult, type ReferenceSearchResponse } from '@/lib/references/search';
import { articleNotes, searchWiki, type WikiArticle } from '@/lib/references/wiki';
import { openNotes, searchOpen, type OpenResult, type OpenSource } from '@/lib/references/open-sources';
import { modesFor, type FindMode } from '@/lib/references/for-pack';
import { useSearchParam } from '@/lib/hooks/useSearchParam';
import { FILM_SEARCH_BY, FILM_SEARCH_LABEL, filmLabel, filmNotes, searchFilms, stillNotes, stillsQueries, type FilmResult, type FilmSearchBy } from '@/lib/references/films';
import { studio, type Media } from '@/lib/studio';
import { REFERENCE_KIND_LABEL } from '@/lib/references/script-brief';
import { FromYourScript, type BriefSearch } from './FromYourScript';
import { searchVideos, videoNotes, type VideoKind, type VideoResult } from '@/lib/references/videos';
import { recall, remember, restart, searchKey } from '@/lib/references/fresh';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cx } from '../ui';
import s from '../studio.module.css';

type Mode = FindMode;

const ICON_XS = { width: 'var(--icon-xs)', height: 'var(--icon-xs)' } as const;
const MODE_LABEL: Record<Mode, React.ReactNode> = {
  films: <><Clapperboard style={ICON_XS} aria-hidden /> Films</>,
  images: <><ImageIcon style={ICON_XS} aria-hidden /> Images</>,
  videos: <><Video style={ICON_XS} aria-hidden /> Clips &amp; videos</>,
  wiki: <><BookOpen style={ICON_XS} aria-hidden /> Wiki</>,
  books: <><Library style={ICON_XS} aria-hidden /> Books</>,
  art: <><Palette style={ICON_XS} aria-hidden /> Art</>,
};
type SearchState = 'idle' | 'loading' | 'done' | 'error';

/** The board a film and its stills land on when no board is chosen: they belong together. */
const FILM_BOARD = 'Film references';
/** The address a kept open-source result is saved under: an artwork's picture, a book's page. Kept and Keep read the same one. */
const keptUrlOf = (r: OpenResult): string =>
  r.source === 'Art Institute of Chicago' && r.thumbnail ? r.thumbnail.replace('/full/400,/', '/full/843,/') : r.url;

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
export function FindReferences({ projectId, userId, existingUrls, board, onAdded, onSeeLibrary, initialSearch, format }: {
  projectId: string;
  userId: string;
  existingUrls: Set<string>;
  board?: string | null;
  onAdded: (m: Media) => void;
  /** Go to References to see what was kept. */
  onSeeLibrary?: () => void;
  /** A scene search chosen on References, run once when Find opens. */
  initialSearch?: BriefSearch | null;
  /** The project's format: its form decides which searches lead (lib/references/for-pack). */
  format?: string | null;
}) {
  const modes = modesFor(format);
  // A search opened from elsewhere (the command palette): `find` names it, `q` carries the words.
  const askedMode = useSearchParam('find');
  const askedQuery = useSearchParam('q');
  const [mode, setMode] = useState<Mode>(() => (modes as string[]).includes(askedMode ?? '') ? (askedMode as Mode) : modes[0]);
  const [filmQuery, setFilmQuery] = useState('');
  const [imageQuery, setImageQuery] = useState('');
  // The words the results on screen answer: More pages those, not whatever has been typed since.
  const [imageRan, setImageRan] = useState('');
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
  // Said when a repeated search has shown every result for its words and begins again from the top.
  const [notice, setNotice] = useState<string | null>(null);
  // A scene's stills ask for wide photographs; a search typed in the box asks for any image.
  const [imageKind, setImageKind] = useState<'stills' | undefined>(undefined);
  /** What a search should leave out: what the project already holds and what these words already showed. */
  const without = (key: string) => new Set([...recall(key).seen, ...existingUrls]);
  const ALL_SHOWN = 'That was every result for these words, so they start again from the top. Change a word for new ones.';
  // Paging: which page of images is showing, how many there are, and which source answered (paging stays with it).
  const [imagePage, setImagePage] = useState(1);
  const [imagePages, setImagePages] = useState(0);
  const [imageProvider, setImageProvider] = useState<ReferenceSearchResponse['provider']>(undefined);
  const [imageMore, setImageMore] = useState(false);
  const [wikiQuery, setWikiQuery] = useState('');
  const [wikiRan, setWikiRan] = useState('');
  const [articles, setArticles] = useState<WikiArticle[]>([]);
  const [wikiState, setWikiState] = useState<SearchState>('idle');
  const [wikiPage, setWikiPage] = useState(1);
  const [wikiMore, setWikiMore] = useState(false);
  const [wikiMoreBusy, setWikiMoreBusy] = useState(false);
  // Books and art: one search each, its own words and results kept while the other is open.
  const [openQuery, setOpenQuery] = useState<Record<OpenSource, string>>({ books: '', art: '' });
  const [openResults, setOpenResults] = useState<Record<OpenSource, OpenResult[]>>({ books: [], art: [] });
  const [openState, setOpenState] = useState<Record<OpenSource, SearchState>>({ books: 'idle', art: 'idle' });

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

  /**
   * Runs each search in turn until one finds something; the box shows the one that did. Asking the same words again
   * starts where they last stopped and leaves out what they showed and what the project holds (lib/references/fresh).
   */
  const runImages = async (queries: string[], film: FilmResult | null, kind?: 'stills') => {
    const qs = queries.map((q) => q.trim()).filter(Boolean);
    if (!qs.length) return;
    setStillsOf(film);
    setImageKind(kind);
    setImageState('loading');
    setError(null);
    setNotice(null);
    try {
      let found: ReferenceSearchResponse | null = null;
      let shown: ReferenceResult[] = [];
      for (const q of qs) {
        const key = searchKey(`images:${kind ?? 'any'}`, q);
        let page = recall(key, 1).next;
        for (let tries = 0; tries < 2 && !shown.length; tries++) {
          const answer = await searchReferences(q, page, undefined, kind);
          if (answer.unavailable) { setImageState('error'); return; }
          found = answer;
          const skip = without(key);
          shown = answer.results.filter((r) => !skip.has(r.url));
          if (shown.length) { remember(key, shown.map((r) => r.url), answer.page + 1); break; }
          if (answer.page < answer.totalPages) { page = answer.page + 1; continue; }
          if (recall(key).seen.size && page > 1) {
            // Every page shown: begin again, still without what the project holds.
            restart(key, 1);
            setNotice(ALL_SHOWN);
            page = 1;
            continue;
          }
          break;
        }
        if (shown.length) { setImageQuery(q); setImageRan(q); break; }
      }
      setResults(shown);
      setImagePage(found?.page ?? 1);
      setImagePages(found?.totalPages ?? 0);
      setImageProvider(found?.provider);
      setImageState('done');
    } catch {
      setImageState('error');
    }
  };

  /** The next page of the same image search, added under what is showing. */
  const moreImages = async () => {
    if (imageMore || imagePage >= imagePages) return;
    setImageMore(true);
    const q = imageRan || imageQuery;
    const answer = await searchReferences(q, imagePage + 1, imageProvider, imageKind);
    setImageMore(false);
    if (answer.unavailable) { setError('More images couldn’t be loaded just now. Try again shortly.'); return; }
    const key = searchKey(`images:${imageKind ?? 'any'}`, q);
    const skip = without(key);
    const fresh = answer.results.filter((r) => !skip.has(r.url) && !results.some((p) => p.url === r.url));
    remember(key, fresh.map((r) => r.url), answer.page + 1);
    setResults((prev) => [...prev, ...fresh.filter((r) => !prev.some((p) => p.url === r.url))]);
    setImagePage(answer.page);
    setImagePages(answer.results.length ? answer.totalPages : answer.page);
  };

  const runWiki = async (q: string) => {
    if (!q.trim()) return;
    setWikiState('loading');
    setError(null);
    setNotice(null);
    // The same words again: the next page, without the articles they showed or the project holds.
    const key = searchKey('wiki', q);
    let page = recall(key, 1).next;
    let answer = await searchWiki(q, page);
    let shown = answer.results.filter((a) => !without(key).has(a.url));
    if (!answer.unavailable && !shown.length && page > 1) {
      restart(key, 1);
      setNotice(ALL_SHOWN);
      page = 1;
      answer = await searchWiki(q, 1);
      shown = answer.results.filter((a) => !existingUrls.has(a.url));
    }
    remember(key, shown.map((a) => a.url), answer.more ? page + 1 : page);
    setWikiRan(q);
    setArticles(shown);
    setWikiPage(page);
    setWikiMore(answer.more);
    setWikiState(answer.unavailable ? 'error' : 'done');
  };
  const moreWiki = async () => {
    if (wikiMoreBusy || !wikiMore) return;
    setWikiMoreBusy(true);
    const answer = await searchWiki(wikiRan || wikiQuery, wikiPage + 1);
    setWikiMoreBusy(false);
    if (answer.unavailable) { setError('More articles couldn’t be loaded just now. Try again shortly.'); return; }
    const key = searchKey('wiki', wikiRan || wikiQuery);
    const skip = without(key);
    const fresh = answer.results.filter((a) => !skip.has(a.url));
    remember(key, fresh.map((a) => a.url), wikiPage + 2);
    setArticles((prev) => [...prev, ...fresh.filter((a) => !prev.some((p) => p.id === a.id))]);
    setWikiPage(wikiPage + 1);
    setWikiMore(answer.more && answer.results.length > 0);
  };

  // The newest search per source: a slower, older answer is dropped instead of replacing a newer one.
  const openAsk = useRef<Record<OpenSource, number>>({ books: 0, art: 0 });
  const runOpen = async (source: OpenSource, q: string) => {
    if (!q.trim()) return;
    const ask = ++openAsk.current[source];
    setOpenState((st) => ({ ...st, [source]: 'loading' }));
    setError(null);
    setNotice(null);
    // The same words again: the next page, without what they showed or the project holds.
    const key = searchKey(source, q);
    let page = recall(key, 1).next;
    let answer = await searchOpen(source, q, page);
    let shown = answer.results.filter((r) => !without(key).has(keptUrlOf(r)));
    if (!answer.unavailable && !shown.length && page > 1) {
      restart(key, 1);
      setNotice(ALL_SHOWN);
      page = 1;
      answer = await searchOpen(source, q, 1);
      shown = answer.results.filter((r) => !existingUrls.has(keptUrlOf(r)));
    }
    if (ask !== openAsk.current[source]) return;
    remember(key, shown.map(keptUrlOf), page + 1);
    setOpenResults((r) => ({ ...r, [source]: shown }));
    setOpenState((st) => ({ ...st, [source]: answer.unavailable ? 'error' : 'done' }));
  };

  const runVideos = async (q: string, kind: VideoKind) => {
    if (!q.trim()) return;
    setVideoKind(kind);
    setVideoQuery(q);
    setMode('videos');
    setVideoState('loading');
    setError(null);
    setNotice(null);
    // The same words again: from where they stopped (an Archive page or a YouTube token), without what they showed or the project holds.
    const key = searchKey(`videos:${kind}`, q);
    const mem = recall(key);
    let answer = await searchVideos(q, kind, mem.cursor ?? null);
    let shown = answer.results.filter((v) => !without(key).has(v.url));
    if (!answer.unavailable && !shown.length && mem.seen.size) {
      restart(key);
      setNotice(ALL_SHOWN);
      answer = await searchVideos(q, kind, null);
      shown = answer.results.filter((v) => !existingUrls.has(v.url));
    }
    remember(key, shown.map((v) => v.url), 0, answer.next ?? null);
    setVideos(shown);
    setVideoProvider(answer.provider === 'youtube' ? 'YouTube' : answer.provider === 'archive' ? 'Internet Archive' : null);
    setVideoState(answer.unavailable ? 'error' : 'done');
  };

  /** One of the scene's searches, run where it belongs. Music lives in Sound, with the query in the address. */
  const briefSearch = ({ kind, query }: BriefSearch) => {
    if (kind === 'stills') { setMode('images'); setImageQuery(query); void runImages([query], null, 'stills'); }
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

  // The search named in the address (from the command palette) runs once, in its own mode.
  const ranAsked = useRef<string | null>(null);
  useEffect(() => {
    const q = askedQuery?.trim();
    if (!q || !askedMode || ranAsked.current === `${askedMode}:${q}`) return;
    if (!(modes as string[]).includes(askedMode)) return;
    ranAsked.current = `${askedMode}:${q}`;
    // Asked once: the address drops it, so coming back to Find (or a reload) does not run it over a later search.
    const here = new URL(window.location.href);
    here.searchParams.delete('find');
    here.searchParams.delete('q');
    window.history.replaceState(window.history.state, '', `${here.pathname}${here.search}${here.hash}`);
    const m = askedMode as Mode;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a search arrives in the address, once
    setMode(m);
    if (m === 'films') { setFilmQuery(q); void runFilms(q); }
    else if (m === 'videos') void runVideos(q, videoKind);
    else if (m === 'wiki') { setWikiQuery(q); void runWiki(q); }
    else if (m === 'books' || m === 'art') { setOpenQuery((o) => ({ ...o, [m]: q })); void runOpen(m, q); }
    else { setImageQuery(q); void runImages([q], null); }
    // The runners read only what they are given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askedMode, askedQuery]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'films') void runFilms(filmQuery);
    else if (mode === 'videos') void runVideos(videoQuery, videoKind);
    else if (mode === 'wiki') void runWiki(wikiQuery);
    else if (mode === 'books' || mode === 'art') void runOpen(mode, openQuery[mode]);
    // The scene's stills search asked again keeps asking for stills; other words are any image.
    else void runImages([imageQuery], null, imageKind && imageQuery.trim() === imageRan ? imageKind : undefined);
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

  const keepOpen = async (r: OpenResult) => {
    mark(r.id, true);
    setError(null);
    try {
      // An artwork comes in as its picture; a book as a link to its page, with its cover-bearing notes.
      const url = keptUrlOf(r);
      const m = r.source === 'Art Institute of Chicago' && r.thumbnail
        ? await studio.addLink(projectId, userId, { url, title: r.title, board: board ?? null, notes: openNotes(r) })
        : await studio.addLink(projectId, userId, { url, title: r.creator ? `${r.title} — ${r.creator}` : r.title, board: board ?? null, notes: openNotes(r) });
      onAdded(m);
      setAdded((prev) => new Set(prev).add(url));
      setKept((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add');
    } finally {
      mark(r.id, false);
    }
  };

  const keepArticle = async (a: WikiArticle) => {
    mark(a.id, true);
    setError(null);
    try {
      const m = await studio.addLink(projectId, userId, { url: a.url, title: a.title, board: board ?? null, notes: articleNotes(a) });
      onAdded(m);
      setAdded((prev) => new Set(prev).add(a.url));
      setKept((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add');
    } finally {
      mark(a.id, false);
    }
  };

  const isKept = (url: string) => added.has(url) || existingUrls.has(url);
  const state = mode === 'films' ? filmState : mode === 'videos' ? videoState : mode === 'wiki' ? wikiState : mode === 'books' || mode === 'art' ? openState[mode] : imageState;
  const query = mode === 'films' ? filmQuery : mode === 'videos' ? videoQuery : mode === 'wiki' ? wikiQuery : mode === 'books' || mode === 'art' ? openQuery[mode] : imageQuery;
  const placeholder = mode === 'books'
    ? 'A book, an author, a subject: "noir fiction", "Raymond Chandler"'
    : mode === 'art'
    ? 'A look, a period, a painter: "night street", "Edward Hopper"'
    : mode === 'wiki'
    ? 'A place, a period, a subject: "1940s Los Angeles", "film noir"'
    : mode === 'videos'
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
          options={modes.map((m) => ({ value: m, label: MODE_LABEL[m] }))}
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
          aria-label={mode === 'films' ? 'Search films' : mode === 'videos' ? 'Search clips and videos' : mode === 'wiki' ? 'Search Wikipedia' : mode === 'books' ? 'Search books' : mode === 'art' ? 'Search art' : 'Search images'}
          icon={<Search size={14} />}
          data-autofocus
          autoFocus
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            const v = e.target.value;
            if (mode === 'films') setFilmQuery(v);
            else if (mode === 'videos') setVideoQuery(v);
            else if (mode === 'wiki') setWikiQuery(v);
            else if (mode === 'books' || mode === 'art') setOpenQuery((q) => ({ ...q, [mode]: v }));
            else setImageQuery(v);
          }}
          style={{ flex: '1 1 220px' }}
        />
        <Button type="submit" size="sm" disabled={!query.trim() || state === 'loading'}>{state === 'loading' ? 'Searching…' : 'Search'}</Button>
      </form>

      {error && <p className={cx(s.hint, s.queueError)} role="alert" style={{ marginBottom: 12 }}>{error}</p>}
      {notice && <p className={s.hint} role="status" style={{ marginBottom: 12 }}>{notice}</p>}
      {state === 'idle' && mode === 'images' && <p className={s.hint}>Openly licensed images from Openverse, or Wikimedia Commons when Openverse can&rsquo;t answer. Kept images keep their creator and source in the notes, for credit.</p>}
      {state === 'idle' && mode === 'books' && <p className={s.hint}>Books from Open Library: comparables, a period&rsquo;s reading, a subject. A kept book lands in References as a link with its author and year.</p>}
      {state === 'idle' && mode === 'art' && <p className={s.hint}>Public-domain art from the Art Institute of Chicago (free to use, CC0). A kept artwork lands in References as its picture, with the artist and date for credit.</p>}
      {state === 'idle' && mode === 'wiki' && <p className={s.hint}>Wikipedia articles on a place, a period or a subject. A kept article lands in References as a link with its first lines. Any other article, a Pinterest pin or a page: paste its link with Add link in References.</p>}
      {state === 'idle' && mode === 'films' && <p className={s.hint}>Look a film up by its title, its director or its cinematographer (open data from Wikidata). Keep it in the library with who made it and how it looks, then find stills from it.</p>}
      {state === 'idle' && mode === 'videos' && <p className={s.hint}>Clips, films and music videos from the Internet Archive&rsquo;s open collections{videoProvider ? ` (last search: ${videoProvider})` : ''}. Kept videos land in References as links with their source.</p>}
      {state === 'error' && <p className={s.hint}>Search is unavailable right now. Try again shortly.</p>}
      {state === 'done' && ((mode === 'films' && films.length === 0) || (mode === 'images' && results.length === 0) || (mode === 'videos' && videos.length === 0) || (mode === 'wiki' && articles.length === 0) || ((mode === 'books' || mode === 'art') && openResults[mode].length === 0)) && <p className={s.hint}>Nothing found. Try different words{mode === 'films' ? ' or another way to search' : ''}.</p>}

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
      {mode === 'images' && imageState === 'done' && results.length > 0 && (
        <div className={s.row} style={{ marginTop: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span className={s.hint}>{results.length} from {imageProvider === 'commons' ? 'Wikimedia Commons' : 'Openverse'}</span>
          {imagePage < imagePages && <Button variant="quiet" size="sm" onClick={() => void moreImages()} isLoading={imageMore} disabled={imageMore}>More images</Button>}
        </div>
      )}

      {(mode === 'books' || mode === 'art') && openState[mode] === 'done' && openResults[mode].length > 0 && (
        <>
          <div className={s.grid}>
            {openResults[mode].map((r) => (
              <div key={r.id} className={s.card} style={{ cursor: 'default' }}>
                <div className={s.thumb}>
                  {r.thumbnail
                    // eslint-disable-next-line @next/next/no-img-element -- covers and artworks from Open Library's and the Art Institute's servers
                    ? <img src={r.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    : <Library style={{ width: 'var(--icon-lg)', height: 'var(--icon-lg)' }} aria-hidden />}
                </div>
                <div className={s.cardBody}>
                  <div className={s.cardTitle} title={r.title}>{r.title}</div>
                  <div className={s.hint} style={{ fontSize: 11 }}>{[r.creator, r.year].filter(Boolean).join(' · ')}</div>
                  <div className={s.row} style={{ gap: 6, flexWrap: 'wrap' }}>
                    {keepButton(r.id, keptUrlOf(r), () => void keepOpen(r), 'Keep')}
                    <Button variant="ghost" size="sm" onClick={() => window.open(r.url, '_blank', 'noopener,noreferrer')}>Open</Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className={s.hint} style={{ marginTop: 12 }}>From {mode === 'books' ? 'Open Library' : 'the Art Institute of Chicago (public domain)'}</p>
        </>
      )}

      {mode === 'wiki' && wikiState === 'done' && articles.length > 0 && (
        <>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }} aria-label="Articles found">
            {articles.map((a) => (
              <li key={a.id} className={s.card} style={{ cursor: 'default', display: 'flex', gap: 12, alignItems: 'flex-start', padding: 12, flexWrap: 'wrap' }}>
                {a.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element -- article pictures from Wikimedia's servers
                  <img src={a.thumbnail} alt="" width={72} height={72} loading="lazy" referrerPolicy="no-referrer" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
                )}
                <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <div className={s.cardTitle}>{a.title}</div>
                  {a.summary && <div className={s.hint}>{a.summary}</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <Button variant="ghost" size="sm" onClick={() => window.open(a.url, '_blank', 'noopener,noreferrer')}>Read</Button>
                  {keepButton(a.id, a.url, () => void keepArticle(a), 'Keep')}
                </div>
              </li>
            ))}
          </ul>
          <div className={s.row} style={{ marginTop: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <span className={s.hint}>From Wikipedia</span>
            {wikiMore && <Button variant="quiet" size="sm" onClick={() => void moreWiki()} isLoading={wikiMoreBusy} disabled={wikiMoreBusy}>More articles</Button>}
          </div>
        </>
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
