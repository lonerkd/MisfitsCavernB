'use client';

import { useEffect, useRef, useState } from 'react';
import { Disc, ExternalLink, Pause, Play } from 'lucide-react';
import { searchCatalogue, spotifySearchLink, type CatalogueTrack } from '@/lib/music/catalogue';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type State = 'idle' | 'loading' | 'done' | 'error';

const ICON = {
  xs: { width: 'var(--icon-xs)', height: 'var(--icon-xs)', flexShrink: 0 },
  md: { width: 'var(--icon-md)', height: 'var(--icon-md)', flexShrink: 0 },
} as const;
const icon = (v: keyof typeof ICON) => ICON[v];

const minutes = (ms: number | null) => {
  if (!ms) return null;
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Song search with no Spotify connection (lib/music/catalogue): find a track,
 * hear its 30-second preview, save it to the project (its page link, from Apple or Deezer) when the person may add to it, and open it on
 * Spotify, where the connection plays it in full. `initialQuery` is a scene's
 * music search, run once when it arrives.
 */
export function CatalogueSearch({ initialQuery, onSave }: { initialQuery?: string | null; /** Given when the person can add to the project: saves the song (its page link) to the library. */ onSave?: (t: CatalogueTrack) => Promise<boolean> }) {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState(initialQuery ?? '');
  const [tracks, setTracks] = useState<CatalogueTrack[]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [state, setState] = useState<State>('idle');
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const run = async (q: string) => {
    if (!q.trim()) return;
    setState('loading');
    const answer = await searchCatalogue(q);
    setTracks(answer.tracks);
    setSource(answer.source === 'apple' ? 'Apple Music' : answer.source === 'deezer' ? 'Deezer' : null);
    setState(answer.unavailable ? 'error' : 'done');
  };

  const ran = useRef<string | null>(null);
  useEffect(() => {
    if (!initialQuery || ran.current === initialQuery) return;
    ran.current = initialQuery;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a scene's search arrives from outside, once
    setQuery(initialQuery);
    void run(initialQuery);
  }, [initialQuery]);

  // One preview at a time, and none left playing when the search goes away.
  useEffect(() => () => { audio.current?.pause(); }, []);
  const toggle = (t: CatalogueTrack) => {
    if (!t.previewUrl) return;
    if (playing === t.id) { audio.current?.pause(); setPlaying(null); return; }
    audio.current?.pause();
    const a = new Audio(t.previewUrl);
    a.onended = () => setPlaying((p) => (p === t.id ? null : p));
    a.onerror = () => setPlaying((p) => (p === t.id ? null : p));
    audio.current = a;
    setPlaying(t.id);
    void a.play().catch(() => setPlaying(null));
  };

  return (
    <section aria-label="Find a song without Spotify" className="max-w-4xl">
      <form className="flex gap-3 items-end flex-wrap mb-4" role="search" onSubmit={(e) => { e.preventDefault(); void run(query); }}>
        <div className="flex-1 min-w-[14rem]">
          <Input label="Find a song (30-second previews)" type="text" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Button type="submit" variant="solid" className="min-h-[52px] px-8" isLoading={state === 'loading'} disabled={!query.trim()}>
          Search
        </Button>
      </form>

      {state === 'idle' && <p className="mc-text text-xs text-[var(--fg-dim)]">Search any song and hear a preview here. Open it on Spotify to play it in full; connect Spotify above to save songs to the project and tag them to scenes.</p>}
      {state === 'error' && <p className="mc-text text-xs text-[var(--fg-dim)]" role="status">Song search is unavailable right now. Try again shortly.</p>}
      {state === 'done' && tracks.length === 0 && <p className="mc-text text-xs text-[var(--fg-dim)]" role="status">No songs found for “{query}”. Try the artist’s name, or fewer words.</p>}
      {state === 'done' && tracks.length > 0 && (
        <>
          {source && <p className="mc-text text-xs text-[var(--fg-dim)] mb-3">{tracks.length} songs from {source}.</p>}
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3" aria-label="Songs found">
            {tracks.map((t) => (
              <li key={t.id} className="p-3 rounded-xl border border-[rgba(var(--ink-rgb),0.06)] flex items-center gap-3" style={{ background: 'var(--surface)' }}>
                {t.artwork
                  // eslint-disable-next-line @next/next/no-img-element -- catalogue artwork from Apple's and Deezer's CDNs
                  ? <img src={t.artwork} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" className="w-12 h-12 rounded object-cover shrink-0" />
                  : <div className="w-12 h-12 rounded bg-[rgba(var(--ink-rgb),0.05)] flex items-center justify-center shrink-0"><Disc style={icon('md')} className="opacity-40" aria-hidden /></div>}
                <div className="min-w-0 flex-1">
                  <h4 className="mc-title text-sm truncate" title={t.title}>{t.title}</h4>
                  <p className="mc-text text-xs text-[var(--fg-dim)] truncate">{[t.artist, t.album, minutes(t.durationMs)].filter(Boolean).join(' · ')}</p>
                </div>
                {t.previewUrl && (
                  <Button type="button" variant="icon" aria-label={playing === t.id ? `Stop the preview of ${t.title}` : `Play a preview of ${t.title}`} aria-pressed={playing === t.id}
                    className="w-11 h-11 md:w-9 md:h-9 rounded flex items-center justify-center" onClick={() => toggle(t)}>
                    {playing === t.id ? <Pause style={icon('md')} aria-hidden /> : <Play style={icon('md')} aria-hidden />}
                  </Button>
                )}
                {onSave && t.pageUrl && (
                  <Button type="button" variant="ghost" size="sm" disabled={savedIds.has(t.id)} aria-label={`Save ${t.title} to the project`}
                    onClick={async () => { if (await onSave(t)) setSavedIds((s) => new Set(s).add(t.id)); }}>
                    {savedIds.has(t.id) ? 'Saved' : 'Save'}
                  </Button>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={() => window.open(spotifySearchLink(t), '_blank', 'noopener,noreferrer')}>
                  <ExternalLink style={icon('xs')} aria-hidden /> Spotify
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
