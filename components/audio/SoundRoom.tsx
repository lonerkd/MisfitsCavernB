'use client';

// The Sound room: Spotify connect/search, the deck, music per scene, the
// project's sound library, script-mood matches and tag-to-scene. It lived at
// /soundtrack until the Studio IA restructure (owner, 2026-12-10) folded it
// into the Library as § Sound — the Library header leads, this is the room
// under it. Its inner tab is `&sound=scenes|search|library` in the Studio
// address; the old route redirects here (lib/os/legacy-routes).

import React, { useState, useEffect, useCallback } from 'react';
import { parseSoundTab, SOUND_TABS, type SoundTab } from '@/lib/audio/links';
import { useSearchParam } from '@/lib/hooks/useSearchParam';
import { motion, AnimatePresence } from 'framer-motion';
import { Disc, Search, ShieldAlert, Play, Plus, Wand2 } from 'lucide-react';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { redirectToSpotifyAuth, SPOTIFY_CONFIGURED, SPOTIFY_SETUP_GUIDANCE } from '@/lib/spotify/auth';
import { freshTracks } from '@/lib/spotify/fresh-tracks';
import { scriptBrief, type ScriptBrief } from '@/lib/references/script-brief';
import { musicQuery } from '@/lib/references/music-search';
import { nextAttempt } from '@/lib/references/fresh';
import { readAnswers } from '@/lib/os/facts';
import { SpotifyPreview } from '@/components/audio/SpotifyPreview';
import { loadReadingContext } from '@/lib/studio/reading-context';
import { CatalogueSearch } from '@/components/audio/CatalogueSearch';
import type { CatalogueTrack } from '@/lib/music/catalogue';
import { SoundDeck } from '@/components/audio/SoundDeck';
import { useCanShape } from '@/lib/brief';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { addAudioRef, getLatestScript, listAudioRefs, listSceneChoices } from '@/lib/supabase/audio';
import { SoundPost } from '@/components/audio/SoundPost';
import { ProjectMatches } from '@/components/audio/ProjectMatches';
import { TagToScene, type SceneChoice } from '@/components/audio/TagToScene';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { awaitOSUser, type Project } from '@/lib/os';
import { usePhoneLayout } from '@/lib/os/usePhone';

// The scenes timeline and the sound library are their own rooms: loaded when
// opened, so the Library's first load stays light.
const SceneTimeline = lazyPanel(() => import('@/components/audio/SceneTimeline').then((m) => m.SceneTimeline), { loading: () => <Skeleton height={96} radius="var(--r-lg, 12px)" style={{ background: 'var(--surface)' }} /> });
const SoundLibrary = lazyPanel(() => import('@/components/audio/SoundLibrary').then((m) => m.SoundLibrary), { loading: () => <Skeleton height={64} radius="var(--r-lg, 12px)" style={{ background: 'var(--surface)' }} /> });

/** A Spotify search result, in the shape the cards read (tracks, playlists and albums share it). */
interface SpotifyItem {
  id: string;
  name: string;
  uri: string;
  type: string;
  artists?: { name: string }[];
  album?: { name?: string; images?: { url: string }[] };
  duration_ms?: number;
  images?: { url: string }[];
  owner?: { display_name?: string };
}

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export function SoundRoom({ project, userId }: {
  /** The Studio's open project — the room works on the same project as the tab around it. */
  project: Pick<Project, 'id' | 'title' | 'creator_id'> | null;
  userId: string | null;
}) {
  const { isAuthenticated, isPremium, playUri } = useSpotify();
  const { toast } = useToast();
  const phone = usePhoneLayout().phone;
  const canTag = useCanShape(project?.id, !!userId && project?.creator_id === userId);

  // `&sound=scenes|library|search` opens that room (the editor's Sound panel
  // links here); following another such link while here switches it, and
  // choosing a room writes it back so the address always names what's open.
  const soundParam = useSearchParam('sound');
  const [activeTab, setActiveTab] = useState<SoundTab>(() => parseSoundTab(soundParam));
  const [seenSoundParam, setSeenSoundParam] = useState(soundParam);
  if (soundParam !== seenSoundParam) {
    setSeenSoundParam(soundParam);
    if (soundParam) setActiveTab(parseSoundTab(soundParam, activeTab));
  }
  const selectTab = useCallback((tab: SoundTab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set('sound', tab);
    window.history.replaceState(null, '', url);
  }, []);

  // `&q=` arrives from Find's script panel (a scene's music search): the box
  // opens with those words and, once Spotify is connected, runs them once.
  const qParam = useSearchParam('q');
  const [searchQuery, setSearchQuery] = useState(() => qParam ?? '');
  const [ranQ, setRanQ] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SpotifyItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // What the project already saved stays out of the results (by Spotify uri); loaded once a project's search is open.
  const [saved, setSaved] = useState<{ projectId: string; uris: Set<string> } | null>(null);
  useEffect(() => {
    const pid = project?.id;
    if (activeTab !== 'search' || !isAuthenticated || !pid || saved?.projectId === pid) return;
    let live = true;
    listAudioRefs(pid)
      .then((refs) => { if (live) setSaved({ projectId: pid, uris: new Set(refs.map((r) => r.uri).filter((u): u is string => !!u)) }); })
      .catch(() => { if (live) setSaved({ projectId: pid, uris: new Set() }); });
    return () => { live = false; };
  }, [activeTab, isAuthenticated, project?.id, saved?.projectId]);
  const savedUris = saved && saved.projectId === project?.id ? saved.uris : null;

  // Every search runs here: filtered (no spoken word), without what the project saved, and fresh when asked again
  // (lib/spotify/fresh-tracks). `quiet` keeps the empty-result note for searches the person typed.
  const runMusicSearch = useCallback(async (query: string, quiet = false) => {
    setIsSearching(true);
    try {
      const { items, startedOver } = await freshTracks<SpotifyItem>(query, savedUris ?? undefined);
      setSearchResults(items);
      if (startedOver) toast('That was every result for these words, so they start again from the top. Change a word for new ones.', 'info');
      else if (!items.length && !quiet) toast(`Spotify found no music for “${query.trim()}”. Try the artist’s name, or fewer words.`, 'info');
    } catch (err) {
      toast('Search failed: ' + messageOf(err), 'error');
    } finally {
      setIsSearching(false);
    }
  }, [savedUris, toast]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    await runMusicSearch(searchQuery);
  };

  // "Find music for this scene": the scene's mood becomes the search, and Find opens with its tracks.
  const [findSceneId, setFindSceneId] = useState<string | null>(null);
  const findForScene = async (query: string, sceneId: string | null) => {
    setFindSceneId(sceneId);
    selectTab('search');
    setSearchQuery(query);
    if (!isAuthenticated) return; // the Find tab asks to connect Spotify
    await runMusicSearch(query);
  };

  // The script's own mood fills the search: its words become the query and the tracks load, with nothing to press. Done once a
  // project is in view and Spotify is connected; "Refresh from the script" does it again, and typing a query is still yours.
  const [filledFor, setFilledFor] = useState<string | null>(null);
  const fillFromScript = useCallback(async (projectId: string, quiet: boolean) => {
    setIsSearching(true);
    try {
      const latest = await getLatestScript(projectId);
      const content = latest?.content;
      const context = latest?.id ? await loadReadingContext(latest.id).catch(() => undefined) : undefined;
      if (!content || !content.trim()) { if (!quiet) toast('This project has no script content yet to read mood from', 'error'); return; }
      const answers = await readAnswers(projectId).catch(() => null);
      const read = scriptBrief(content, context, answers);
      if (!read.topMood) { if (!quiet) toast('This script has no scenes to read mood from yet', 'error'); return; }
      // Asking again moves to the next phrasing of the project's music.
      const query = musicQuery(read.sound, read.topMood, nextAttempt(`script:${projectId}`));
      setSearchQuery(query);
      const { items } = await freshTracks<SpotifyItem>(query, savedUris ?? undefined);
      setSearchResults(items);
      setFilledFor(projectId);
    } catch (err) {
      if (!quiet) toast('Could not search from the script: ' + messageOf(err), 'error');
    } finally {
      setIsSearching(false);
    }
  }, [toast, savedUris]);
  useEffect(() => {
    if (activeTab !== 'search' || !isAuthenticated || !qParam || ranQ === qParam) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runs the linked search once Spotify connects
    setRanQ(qParam);
    setSearchQuery(qParam);
    void runMusicSearch(qParam);
  }, [activeTab, isAuthenticated, qParam, ranQ, runMusicSearch]);
  useEffect(() => {
    if (qParam) return; // a linked search is the person's; do not overwrite it from the script
    if (activeTab !== 'search' || !isAuthenticated || !project?.id || filledFor === project.id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the script's mood once per project
    void fillFromScript(project.id, true);
  }, [activeTab, isAuthenticated, project?.id, filledFor, fillFromScript, qParam]);

  // The scenes a Find result can be tagged to (owners and writers only; RLS decides the rest).
  const [scenes, setScenes] = useState<{ projectId: string; list: SceneChoice[] } | null>(null);
  useEffect(() => {
    const pid = project?.id;
    if (!canTag || !pid || scenes?.projectId === pid) return;
    let live = true;
    listSceneChoices(pid)
      .then((list) => { if (live) setScenes({ projectId: pid, list }); })
      .catch((err: unknown) => { if (live) toast('Could not load the scenes: ' + messageOf(err), 'error'); });
    return () => { live = false; };
  }, [canTag, project?.id, scenes?.projectId, toast]);
  const sceneList = scenes && scenes.projectId === project?.id ? scenes.list : [];

  // The script brief for the scene picker: each scene's mood, place and people
  // make its music search (the same brief Find uses for stills and clips).
  const [brief, setBrief] = useState<{ projectId: string; read: ScriptBrief } | null>(null);
  const [briefScene, setBriefScene] = useState(1);
  useEffect(() => {
    const pid = project?.id;
    if (activeTab !== 'search' || !pid || brief?.projectId === pid) return;
    let live = true;
    getLatestScript(pid)
      .then(async (script) => {
        if (!script?.content?.trim()) return;
        const context = script.id ? await loadReadingContext(script.id).catch(() => undefined) : undefined;
        const answers = await readAnswers(pid).catch(() => null);
        if (live) setBrief({ projectId: pid, read: scriptBrief(script.content!, context, answers) });
      })
      .catch(() => { /* the picker just stays away; search by hand still works */ });
    return () => { live = false; };
  }, [activeTab, project?.id, brief?.projectId]);
  const briefScenes = brief && brief.projectId === project?.id ? brief.read.scenes : [];
  const briefPick = briefScenes.find((sc) => sc.number === briefScene) ?? briefScenes[0] ?? null;

  const saveToProject = async (item: SpotifyItem) => {
    if (!project?.id) {
      toast('No active project selected', 'error');
      return;
    }
    try {
      const userData = { user: await awaitOSUser() };
      await addAudioRef({
        projectId: project.id,
        userId: userData.user?.id ?? null,
        type: 'spotify',
        uri: item.uri,
        title: item.name,
        description: item.artists?.[0]?.name || (item.type === 'playlist' ? 'Spotify playlist' : 'Spotify'),
      });
      setSaved((prev) => (prev && prev.projectId === project.id ? { projectId: prev.projectId, uris: new Set([...prev.uris, item.uri]) } : prev));
      toast('Saved to the library', 'success');
    } catch (err) {
      toast('Failed to save to project: ' + messageOf(err), 'error');
    }
  };

  const saveCatalogueSong = async (t: CatalogueTrack): Promise<boolean> => {
    if (!project?.id || !t.pageUrl) { toast('No active project selected', 'error'); return false; }
    try {
      await addAudioRef({ projectId: project.id, userId: (await awaitOSUser())?.id ?? null, type: 'catalogue', uri: t.pageUrl, title: t.title, description: [t.artist, t.album].filter(Boolean).join(' · ') });
      toast('Saved to the library', 'success');
      return true;
    } catch (err) {
      toast('Failed to save to project: ' + messageOf(err), 'error');
      return false;
    }
  };

  // Unconfigured is a state, not a dead button: no client id in this build
  // means Connect could only fail, so the card names what to set instead.
  const connectDisc = <Disc size={20} className="opacity-40 shrink-0" />;
  const connectSpotify = SPOTIFY_CONFIGURED ? (
    <div className="flex items-center gap-4 flex-wrap p-4 mb-6 rounded-xl border border-dashed border-[rgba(var(--ink-rgb),0.1)]">
      {connectDisc}
      <p className="mc-text text-sm text-[var(--fg-dim)] flex-1 min-w-[12rem]">Connect Spotify to search music and hear it here. Premium plays full songs in the app; a Free account hears previews. Your scenes, tags and library work without it.</p>
      <Button variant="solid" onClick={async () => { const problem = await redirectToSpotifyAuth(); if (problem) toast(problem, 'error'); }} className="gap-2 px-6 min-h-[44px]">
        <Disc size={16} /> Connect Spotify
      </Button>
    </div>
  ) : (
    <div className="flex items-start gap-4 flex-wrap p-4 mb-6 rounded-xl border border-dashed border-[rgba(var(--ink-rgb),0.1)]" role="status">
      {connectDisc}
      <div className="flex-1 min-w-[12rem]">
        <p className="mc-text text-sm text-[var(--fg-dim)]">Connect Spotify to search music and hear it here. Premium plays full songs in the app; a Free account hears previews. Your scenes, tags and library work without it.</p>
        <p className="mc-text text-xs text-[var(--fg-dim)] mt-2">{SPOTIFY_SETUP_GUIDANCE}</p>
      </div>
    </div>
  );

  return (
    <div className="overflow-x-hidden">
      {isAuthenticated ? <SoundDeck projectId={project?.id ?? null} /> : null}

      <div role="tablist" aria-label="Sound rooms" className={`flex ${phone ? 'gap-2 mb-4 overflow-x-auto' : 'gap-4 mb-8'} border-b border-[rgba(var(--ink-rgb),0.06)] pb-2`}>
        {SOUND_TABS.map(tab => (
          <Button
            key={tab}
            type="button"
            variant="ghost"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => selectTab(tab)}
            className={`mc-text [text-transform:var(--caps)] tracking-[var(--caps-track)] text-xs px-4 py-2 min-h-[44px] shrink-0 rounded-full transition-colors ${
              activeTab === tab ? 'bg-[rgba(var(--ink-rgb),0.1)] text-[var(--fg-strong)]' : 'text-[var(--fg-dim)] hover:text-[var(--fg-muted)]'
            }`}
          >
            {tab}
          </Button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'scenes' && (
            !project?.id ? (
              <p className="mc-text text-[var(--fg-dim)]">Pick a project — its scenes and their music appear here.</p>
            ) : (
              <>
                <SoundPost projectId={project.id} />
                <SceneTimeline projectId={project.id} projectTitle={project.title} canTag={canTag} onFind={(q, sceneId) => void findForScene(q, sceneId)} />
              </>
            )
          )}

          {activeTab === 'library' && (
            !project?.id ? (
              <div className={`${phone ? 'p-6' : 'p-12'} rounded-2xl border border-dashed border-[rgba(var(--ink-rgb),0.1)] text-center`}>
                <ShieldAlert size={32} className="opacity-20 mb-4 mx-auto" />
                <h3 className="mc-title text-xl mb-2">No active project</h3>
                <p className="mc-text text-sm text-[var(--fg-dim)]">Pick a project to see its sound library.</p>
              </div>
            ) : (
              <SoundLibrary projectId={project.id} projectTitle={project.title} userId={userId} canTag={canTag} />
            )
          )}

          {activeTab === 'search' && !isAuthenticated && (
            <>
              {connectSpotify}
              <CatalogueSearch initialQuery={searchQuery || null} onSave={canTag ? saveCatalogueSong : undefined} />
            </>
          )}
          {activeTab === 'search' && isAuthenticated && (
            <div className="max-w-4xl">
              {briefPick && (
                <div className="flex flex-wrap items-center gap-3 mb-6">
                  <label className="mc-text text-xs text-[var(--fg-dim)]" htmlFor="sound-brief-scene">Music for a scene</label>
                  <Select id="sound-brief-scene" aria-label="Scene" value={String(briefPick.number)} onChange={(e) => setBriefScene(Number(e.target.value))}
                    style={{ flex: '1 1 260px', maxWidth: '100%' }}>
                    {briefScenes.map((sc) => (
                      <option key={sc.number} value={sc.number}>{sc.number} · {sc.heading} · {sc.mood}</option>
                    ))}
                  </Select>
                  <Button type="button" variant="outline" className="min-h-[44px] px-5" title={briefPick.queries.music}
                    onClick={() => {
                      // The first ask is the scene's own query; each ask after it tries the next phrasing of the project's music for this mood.
                      const n = nextAttempt(`scene:${project?.id}:${briefPick.number}`);
                      const query = n === 0 || !brief ? briefPick.queries.music : musicQuery(brief.read.sound, briefPick.mood, n);
                      void findForScene(query, sceneList[briefPick.number - 1]?.id ?? null);
                    }}>
                    <Wand2 size={16} className="mr-2" /> Find for scene {briefPick.number}
                  </Button>
                  <span className="mc-text text-xs text-[var(--fg-dim)]">
                    {briefPick.mood}{briefPick.characters.length ? ` · ${briefPick.characters.join(', ')}` : ''} · “{briefPick.queries.music}”
                  </span>
                </div>
              )}
              <form className={`flex ${phone ? 'flex-col items-stretch gap-3 mb-4' : 'gap-4 items-end mb-8'}`} onSubmit={handleSearch}>
                <div className="flex-1">
                  <Input
                    label="Search Spotify for cinematic tracks..."
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="solid" className="min-h-[52px] px-8" isLoading={isSearching && searchQuery.length > 0}>
                  <Search size={16} className="mr-2" /> Search
                </Button>
                {project?.id && (
                  <Button type="button" variant="outline" className="min-h-[52px] px-6 border-accent text-accent hover:bg-accent/10" onClick={() => void fillFromScript(project.id, false)}>
                    <Wand2 size={16} className="mr-2" /> Refresh from the script
                  </Button>
                )}
              </form>
              {filledFor && filledFor === project?.id && <p className="mc-text text-xs text-[var(--fg-dim)] -mt-4 mb-6">Filled from {project.title}’s script. Change it to search for anything.</p>}

              {project?.id && searchResults.length > 0 && <ProjectMatches projectId={project.id} query={searchQuery} />}
              <p className="mc-text text-xs text-[var(--fg-dim)] mb-3">{isPremium === false
                ? 'This Spotify account is Free, so rows play as previews: Preview opens Spotify’s own player under the row. Premium would play full songs in the app.'
                : isPremium === true
                  ? 'Play plays the full song in the app (Spotify Premium). Preview opens Spotify’s own player under the row instead.'
                  : 'Checking your Spotify account… Preview opens Spotify’s own player under the row; full in-app playback needs Premium.'}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {searchResults.map((item) => (
                  <SpotifyPreview key={item.id} kind={item.type === 'playlist' ? 'playlist' : item.type === 'album' ? 'album' : 'track'} id={item.id} label={item.name}>{(previewButton, previewFrame) => (
                  <div className="p-3 md:p-4 rounded-xl border border-[rgba(var(--ink-rgb),0.06)] group transition-colors" style={{ background: 'var(--surface)' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.05)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--surface)'; }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 overflow-hidden">
                      {(item.album?.images?.[2]?.url || item.images?.[0]?.url) ? (
                        // eslint-disable-next-line @next/next/no-img-element -- playlist art comes from several Spotify CDNs
                        <img src={item.album?.images?.[2]?.url || item.images?.[0]?.url} alt="" width={48} height={48} loading="lazy" className="w-12 h-12 rounded object-cover" />
                      ) : (
                        <div className="w-12 h-12 rounded bg-[rgba(var(--ink-rgb),0.05)] flex items-center justify-center"><Disc size={16} className="opacity-40" /></div>
                      )}
                      <div className="min-w-0">
                        <h4 className="mc-title text-sm truncate">{item.name}</h4>
                        <p className="mc-text text-xs text-[var(--fg-dim)] truncate">{item.artists?.[0]?.name ?? (item.type === 'playlist' ? `Playlist · ${item.owner?.display_name ?? 'Spotify'}` : '')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {previewButton}
                      {isPremium !== false && <Button type="button" variant="icon" aria-label="Play"
                        className="w-11 h-11 md:w-8 md:h-8 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100 hover:bg-[rgba(var(--ok-rgb),0.2)] text-[var(--ok)] transition-all"
                        onClick={() => playUri(item.uri)}
                      >
                        <Play size={16} />
                      </Button>}
                      <Button type="button" variant="icon" aria-label="Save to the library"
                        className="w-11 h-11 md:w-8 md:h-8 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100 hover:bg-[rgba(var(--ink-rgb),0.1)] text-[var(--fg-dim)] hover:text-[var(--fg-strong)] transition-all"
                        title="Save to the library"
                        onClick={() => saveToProject(item)}
                      >
                        <Plus size={16} />
                      </Button>
                    </div>
                  </div>
                  {canTag && project?.id && item.type === 'track' && item.uri && (
                    <TagToScene
                      projectId={project.id}
                      userId={userId}
                      scenes={sceneList}
                      initialSceneId={findSceneId}
                      track={{ uri: item.uri, name: item.name, artist: item.artists?.[0]?.name ?? '' }}
                    />
                  )}
                  {previewFrame}
                  </div>
                  )}</SpotifyPreview>
                ))}
              </div>

              <div className="p-4 md:p-6 mt-8 rounded-2xl bg-[rgba(var(--accent-rgb),0.1)] border border-[rgba(var(--accent-rgb),0.2)] flex gap-4 items-start">
                <ShieldAlert size={20} className="text-[var(--accent)] shrink-0 mt-1" />
                <p className="mc-text text-xs leading-relaxed text-[rgba(var(--accent-rgb),0.8)]">
                  <strong className="text-[var(--accent)]">Copyright Notice:</strong> Searching the public Spotify catalog will return copyrighted material. You may link these to your projects as private references or mood inspiration, but they cannot be exported as part of your final mixed media without a license.
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
