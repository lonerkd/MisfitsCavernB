'use client';

import React, { useState, useEffect, useEffectEvent, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { parseSoundTab, SOUND_TABS, type SoundTab } from '@/lib/audio/links';
import { motion, AnimatePresence } from 'framer-motion';
import { Disc, Search, ShieldAlert, Play, Plus, Wand2 } from 'lucide-react';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { redirectToSpotifyAuth } from '@/lib/spotify/auth';
import { searchSpotify, generateContextualSearchQuery } from '@/lib/spotify/search';
import { SpotifyPreview } from '@/components/audio/SpotifyPreview';
import { SoundDeck } from '@/components/audio/SoundDeck';
import { useProject, useOSGate } from '@/lib/os';
import { HereLine } from '@/components/studio/HereLine';
import { useCanShape } from '@/lib/brief';
import dynamic from 'next/dynamic';
import { addAudioRef, getLatestScript, listSceneChoices } from '@/lib/supabase/audio';
import { ProjectMatches } from '@/components/audio/ProjectMatches';
import { TagToScene, type SceneChoice } from '@/components/audio/TagToScene';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { awaitOSUser } from '@/lib/os';
import { usePhoneLayout } from '@/lib/os/usePhone';

// The Library is its own tab: loaded when it is opened, so the page's first load stays light.
const SceneTimeline = dynamic(() => import('@/components/audio/SceneTimeline').then((m) => m.SceneTimeline), {
  loading: () => <div className="animate-pulse h-24 w-full rounded-xl" style={{ background: 'var(--surface)' }} />,
});
const SoundLibrary = dynamic(() => import('@/components/audio/SoundLibrary').then((m) => m.SoundLibrary), {
  loading: () => <div className="animate-pulse h-16 w-full rounded-xl" style={{ background: 'var(--surface)' }} />,
});

export default function SoundtrackPage() {
  return <Suspense fallback={null}><SoundtrackContent /></Suspense>;
}

function SoundtrackContent() {
  const { isAuthenticated, playUri } = useSpotify();
  const { activeProject } = useProject();
  const { toast } = useToast();
  const phone = usePhoneLayout().phone;
  const pad = phone ? 'p-4' : 'p-12';
  const { user } = useOSGate();
  const canTag = useCanShape(activeProject?.id, !!user?.id && activeProject?.creator_id === user.id);

  // `?tab=scenes|library|search` opens that tab (the editor's Sound panel links here); following another such link while here switches it.
  const tabParam = useSearchParams().get('tab');
  const [activeTab, setActiveTab] = useState<SoundTab>(() => parseSoundTab(tabParam));
  const [seenTabParam, setSeenTabParam] = useState(tabParam);
  if (tabParam !== seenTabParam) {
    setSeenTabParam(tabParam);
    if (tabParam) setActiveTab(parseSoundTab(tabParam, activeTab));
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const results = await searchSpotify(searchQuery, 'track');
      setSearchResults(results || []);
    } catch (err: any) {
      toast('Search failed: ' + err.message, 'error');
    } finally {
      setIsSearching(false);
    }
  };

  // "Find music for this scene": the scene's mood becomes the search, and Find opens with its tracks.
  const [findSceneId, setFindSceneId] = useState<string | null>(null);
  const findForScene = async (query: string, sceneId: string) => {
    setFindSceneId(sceneId);
    setActiveTab('search');
    setSearchQuery(query);
    if (!isAuthenticated) return; // the Find tab asks to connect Spotify
    setIsSearching(true);
    try {
      setSearchResults(await searchSpotify(query, 'track'));
    } catch (err: any) {
      toast('Search failed: ' + err.message, 'error');
    } finally {
      setIsSearching(false);
    }
  };

  // The script's own mood fills the search: its words become the query and the tracks load, with nothing to press. Done once a
  // project is in view and Spotify is connected; "Refresh from the script" does it again, and typing a query is still yours.
  const [filledFor, setFilledFor] = useState<string | null>(null);
  const fillFromScript = useCallback(async (projectId: string, quiet: boolean) => {
    setIsSearching(true);
    try {
      const content = (await getLatestScript(projectId))?.content;
      if (!content || !content.trim()) { if (!quiet) toast('This project has no script content yet to read mood from', 'error'); return; }
      const query = await generateContextualSearchQuery(content);
      setSearchQuery(query);
      setSearchResults((await searchSpotify(query, 'track')) || []);
      setFilledFor(projectId);
    } catch (err: any) {
      if (!quiet) toast('Could not search from the script: ' + err.message, 'error');
    } finally {
      setIsSearching(false);
    }
  }, [toast]);
  useEffect(() => {
    if (activeTab !== 'search' || !isAuthenticated || !activeProject?.id || filledFor === activeProject.id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the script's mood once per project
    void fillFromScript(activeProject.id, true);
  }, [activeTab, isAuthenticated, activeProject?.id, filledFor, fillFromScript]);

  // The scenes a Find result can be tagged to (owners and writers only; RLS decides the rest).
  const [scenes, setScenes] = useState<{ projectId: string; list: SceneChoice[] } | null>(null);
  useEffect(() => {
    const pid = activeProject?.id;
    if (!canTag || !pid || scenes?.projectId === pid) return;
    let live = true;
    listSceneChoices(pid)
      .then((list) => { if (live) setScenes({ projectId: pid, list }); })
      .catch((err: unknown) => { if (live) toast('Could not load the scenes: ' + (err instanceof Error ? err.message : String(err)), 'error'); });
    return () => { live = false; };
  }, [canTag, activeProject?.id, scenes?.projectId, toast]);
  const sceneList = scenes && scenes.projectId === activeProject?.id ? scenes.list : [];

  const saveToProject = async (item: any) => {
    if (!activeProject?.id) {
      toast('No active project selected', 'error');
      return;
    }
    try {
      const userData = { user: await awaitOSUser() };
      await addAudioRef({
        projectId: activeProject.id,
        userId: userData.user?.id ?? null,
        type: 'spotify',
        uri: item.uri,
        title: item.name,
        description: item.artists?.[0]?.name || (item.type === 'playlist' ? 'Spotify playlist' : 'Spotify'),
      });
      toast('Saved to the library', 'success');
    } catch (err: any) {
      toast('Failed to save to project: ' + err.message, 'error');
    }
  };

  const connectSpotify = (
    <div className="flex items-center gap-4 flex-wrap p-4 mb-6 rounded-xl border border-dashed border-[rgba(var(--ink-rgb),0.1)]">
      <Disc size={20} className="opacity-40 shrink-0" />
      <p className="mc-text text-sm text-[var(--fg-dim)] flex-1 min-w-[12rem]">Connect Spotify to search and play music. Your scenes, tags and library work without it.</p>
      <Button variant="solid" onClick={async () => { const problem = await redirectToSpotifyAuth(); if (problem) toast(problem, 'error'); }} className="gap-2 px-6 min-h-[44px]">
        <Disc size={16} /> Connect Spotify
      </Button>
    </div>
  );

  return (
    <div className={`mc-page ${pad} pb-28 overflow-x-hidden`}>
      <header className={`${phone ? 'mb-4' : 'mb-8'} flex items-end justify-between`}>
        <div>
          <h1 className={`mc-title ${phone ? 'text-2xl' : 'text-4xl'} tracking-wide`}>Sound</h1>
          {activeProject && <HereLine tool="soundtrack" />}
          <p className="mc-text text-[var(--fg-dim)] [text-transform:var(--caps)] tracking-[var(--caps-track)] text-xs mt-2">Find music, place it in scenes, and keep the project’s sound</p>
        </div>
      </header>

      {isAuthenticated ? <SoundDeck projectId={activeProject?.id ?? null} /> : null}

      <div role="tablist" aria-label="Sound rooms" className={`flex ${phone ? 'gap-2 mb-4 overflow-x-auto' : 'gap-4 mb-8'} border-b border-[rgba(var(--ink-rgb),0.06)] pb-2`}>
        {SOUND_TABS.map(tab => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`mc-text [text-transform:var(--caps)] tracking-[var(--caps-track)] text-xs px-4 py-2 min-h-[44px] shrink-0 rounded-full transition-colors ${
              activeTab === tab ? 'bg-[rgba(var(--ink-rgb),0.1)] text-[var(--fg-strong)]' : 'text-[var(--fg-dim)] hover:text-[var(--fg-muted)]'
            }`}
          >
            {tab}
          </button>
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
            !activeProject?.id ? (
              <p className="mc-text text-[var(--fg-dim)]">Pick a project — its scenes and their music appear here.</p>
            ) : (
              <SceneTimeline projectId={activeProject.id} projectTitle={activeProject.title} canTag={canTag} onFind={(q, sceneId) => void findForScene(q, sceneId)} />
            )
          )}

          {activeTab === 'library' && (
            !activeProject?.id ? (
              <div className={`${phone ? 'p-6' : 'p-12'} rounded-2xl border border-dashed border-[rgba(var(--ink-rgb),0.1)] text-center`}>
                <ShieldAlert size={32} className="opacity-20 mb-4 mx-auto" />
                <h3 className="mc-title text-xl mb-2">No active project</h3>
                <p className="mc-text text-sm text-[var(--fg-dim)]">Pick a project to see its sound library.</p>
              </div>
            ) : (
              <SoundLibrary projectId={activeProject.id} projectTitle={activeProject.title} userId={user?.id ?? null} canTag={canTag} />
            )
          )}

          {activeTab === 'search' && !isAuthenticated && connectSpotify}
          {activeTab === 'search' && isAuthenticated && (
            <div className="max-w-4xl">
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
                {activeProject?.id && (
                  <Button type="button" variant="outline" className="min-h-[52px] px-6 border-accent text-accent hover:bg-accent/10" onClick={() => void fillFromScript(activeProject.id, false)}>
                    <Wand2 size={16} className="mr-2" /> Refresh from the script
                  </Button>
                )}
              </form>
              {filledFor && filledFor === activeProject?.id && <p className="mc-text text-xs text-[var(--fg-dim)] -mt-4 mb-6">Filled from {activeProject.title}’s script. Change it to search for anything.</p>}

              {activeProject?.id && searchResults.length > 0 && <ProjectMatches projectId={activeProject.id} query={searchQuery} />}
              <p className="mc-text text-xs text-[var(--fg-dim)] mb-3">Play needs Spotify Premium. Preview opens Spotify’s own player under the row: a clip unless you are signed in to Spotify in this browser.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {searchResults.map((item: any) => (
                  <SpotifyPreview key={item.id} kind={item.type === 'playlist' ? 'playlist' : item.type === 'album' ? 'album' : 'track'} id={item.id} label={item.name}>{(previewButton, previewFrame) => (
                  <div className="p-3 md:p-4 rounded-xl border border-[rgba(var(--ink-rgb),0.06)] group transition-colors" style={{ background: 'var(--surface)' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.05)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--surface)'; }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 overflow-hidden">
                      {(item.album?.images?.[2]?.url || item.images?.[0]?.url) ? (
                        // eslint-disable-next-line @next/next/no-img-element -- playlist art comes from several Spotify CDNs
                        <img src={item.album?.images?.[2]?.url || item.images[0].url} alt="" width={48} height={48} loading="lazy" className="w-12 h-12 rounded object-cover" />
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
                      <button aria-label="Play"
                        className="w-11 h-11 md:w-8 md:h-8 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100 hover:bg-[#1ed760]/20 text-[#1ed760] transition-all"
                        onClick={() => playUri(item.uri)}
                      >
                        <Play size={16} />
                      </button>
                      <button aria-label="Save to the library"
                        className="w-11 h-11 md:w-8 md:h-8 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100 hover:bg-[rgba(var(--ink-rgb),0.1)] text-[var(--fg-dim)] hover:text-[var(--fg-strong)] transition-all"
                        title="Save to the library"
                        onClick={() => saveToProject(item)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  {canTag && activeProject?.id && item.type === 'track' && item.uri && (
                    <TagToScene
                      projectId={activeProject.id}
                      userId={user?.id ?? null}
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

              <div className="p-4 md:p-6 mt-8 rounded-2xl bg-[#e8431a]/10 border border-[#e8431a]/20 flex gap-4 items-start">
                <ShieldAlert size={20} className="text-[#e8431a] shrink-0 mt-1" />
                <p className="mc-text text-xs leading-relaxed text-[#e8431a]/80">
                  <strong className="text-[#e8431a]">Copyright Notice:</strong> Searching the public Spotify catalog will return copyrighted material. You may link these to your projects as private references or mood inspiration, but they cannot be exported as part of your final mixed media without a license.
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
