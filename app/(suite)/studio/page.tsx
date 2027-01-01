'use client';

// The Studio — the production workspace of the suite. One project at a time,
// in seven sections and an Office drawer (owner, 2026-12-12, "Ok on ur
// plan"): Home, Write, Library, Prep, Shoot, Post, Release, Office. The
// sections are a layer over the six tabs the address still names
// (lib/os/studio-sections.ts), so every link, split pane and milestone keeps
// working. Data lives in <StudioProvider> and stays live.

import { OutsiderPreview } from '@/components/projects/ViewAs';
import { useViewAs } from '@/lib/os/viewAs';
import { usePresence } from '@/lib/os/PresenceContext';
import { ToolFindProvider, ToolHereContext } from '@/components/studio/toolFind';
import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLocationSearch } from '@/lib/hooks/useSearchParam';
import Link from 'next/link';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Lock } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import GrainOverlay from '@/components/ui/GrainOverlay';
import { PanelLoading } from '@/components/ui/Loading';
import { useOSGate, useProject } from '@/lib/os';
import { getProjectModules } from '@/lib/types/settings';
import { usePillStage } from '@/lib/os/PillContext';
import { useEdgeFades } from '@/components/ui/fades';
import { StudioProvider } from '@/components/studio/StudioContext';

// The brain's island controls load on demand: their read (assembly,
// memory, guidance) is deck furniture, not first paint — and the Studio
// page sits at its bundle cap, so the weight rides in its own chunk.
import { StudioBrainNeedProvider } from '@/components/studio/StudioBrainNeed';
const BrainIslandControls = lazyPanel(() => import('@/components/studio/BrainIslandControls').then((m) => m.BrainIslandControls));
import type { BrainControl } from '@/lib/brain';
import { useProjectProgress } from '@/lib/hooks/useProjectProgress';
import { lifecycleOf } from '@/lib/os/lifecycle';
import { localDay } from '@/lib/writing/core';
import { librarySections, resolveProjectParam, resolveStudioAddress, visibleStudioTabs } from '@/lib/os/studio-tabs';
import { PRODUCTION_VIEW_TOOL, STUDIO_SECTION_TOOL, STUDIO_TAB_TOOL, isPostView, isStoryView, studioTabFor, toolState, type Place, type ProductionView, type StudioSection, type StudioTab } from '@/lib/os/progress';
import { addressToolKey, isFullShape, openSectionTool, sectionHome, sectionLabel, sectionTools, shapeForProject, shapeShows, studioSectionOf, visibleStudioSections, type SectionTool, type StudioSectionId } from '@/lib/os/studio-sections';
import { RailHandle, RailToggle, useRailWidth } from '@/components/studio/RailControls';
import { railMode, RAIL_DEFAULT } from '@/lib/ui/rail-width';
import { PackShapeContext, SectionIcon, SectionRail, SectionToolStrip, StudioBreadcrumb } from '@/components/studio/StudioSections';
import { useFormats } from '@/lib/formats/formats';
import { LockedTool, ProgressContext } from '@/components/progress/LockedTool';
import { ToolIntro } from '@/components/progress/ToolIntro';
import { cx } from '@/components/studio/ui';
import s from '@/components/studio/studio.module.css';
import page from './studio-page.module.css';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

// Each tab's code loads when it's opened, so the Studio opens fast on a phone
// (it used to ship every tab — the stripboard, money, post — up front).
const tabLoading = () => <div className={page.tabLoading}><PanelLoading minHeight={0} /></div>;
const OverviewTab = lazyPanel(() => import('@/components/studio/tabs/OverviewTab').then((m) => m.OverviewTab), { loading: tabLoading });
const LibraryTab = lazyPanel(() => import('@/components/studio/tabs/LibraryTab').then((m) => m.LibraryTab), { loading: tabLoading });
const StoryTab = lazyPanel(() => import('@/components/studio/tabs/StoryTab').then((m) => m.StoryTab), { loading: tabLoading });
const ProductionTab = lazyPanel(() => import('@/components/studio/tabs/ProductionTab').then((m) => m.ProductionTab), { loading: tabLoading });
const PostTab = lazyPanel(() => import('@/components/studio/tabs/PostTab').then((m) => m.PostTab), { loading: tabLoading });
const ShareTab = lazyPanel(() => import('@/components/studio/tabs/ShareTab').then((m) => m.ShareTab), { loading: tabLoading });
const PromosTab = lazyPanel(() => import('@/components/studio/tabs/PromosTab').then((m) => m.PromosTab), { loading: tabLoading });
const PrintSuite = lazyPanel(() => import('@/components/studio/PrintSuite').then((m) => m.PrintSuite), { loading: tabLoading });

type TabId = StudioTab;
/** The tabs the address names, in order; the page shows them as sections. */
const ALL_TABS: TabId[] = ['overview', 'story', 'library', 'production', 'post', 'share'];

/** The open tab, view and section, mirrored in ?tab=&view=&section= so links and reloads land in the same place. */
function useTab(valid: TabId[]): [TabId, ProductionView | null, StudioSection | null, (t: TabId, view?: ProductionView, section?: StudioSection, replace?: boolean) => void] {
  // The address is the source of truth; choosing a tab rewrites it and re-renders.
  const params = new URLSearchParams(useLocationSearch());
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const rawTab = params.get('tab');
  const rawView = params.get('view');
  const rawSection = params.get('section');
  const setTab = useCallback((next: TabId, nextView?: ProductionView, section?: StudioSection, replace?: boolean) => {
    const url = new URL(window.location.href);
    // Tools open in their home tab (lib/os/progress.ts): post tools in Post,
    // the story and world in Story, the breakdown in Production (Prep).
    url.searchParams.set('tab', studioTabFor(next, nextView));
    if (nextView) url.searchParams.set('view', nextView); else url.searchParams.delete('view');
    // A part of the tab to open on (a Story or Library section, the Post
    // tab's finishing path); the tab reads it from the address.
    if (section) url.searchParams.set('section', section); else url.searchParams.delete('section');
    // A move the person made is a history entry, so back/forward walk the
    // Studio's places (useLocationSearch re-reads on popstate). Address
    // rewrites below stay replaceState: they correct a link, they are not a move.
    // A correction (a link to a tool this project's pack hides) replaces the entry, so Back does not walk into it again.
    if (url.href !== window.location.href) window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
    rerender();
  }, []);
  // An old link (?tab=scenes, ?tab=pitch, ?tab=production&view=breakdown, …)
  // lands where the work lives now, and the address says so.
  const resolved = resolveStudioAddress(rawTab, rawView, rawSection);
  useEffect(() => {
    if (!rawTab) return;
    if (resolved.tab === rawTab && (resolved.view ?? null) === (rawView && resolved.view ? rawView : null) && (resolved.section ?? null) === rawSection) return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', resolved.tab);
    if (resolved.view) url.searchParams.set('view', resolved.view); else url.searchParams.delete('view');
    if (resolved.section) url.searchParams.set('section', resolved.section); else url.searchParams.delete('section');
    window.history.replaceState(null, '', url);
  }, [rawTab, rawView, rawSection, resolved.tab, resolved.view, resolved.section]);
  const tab = valid.includes(resolved.tab) ? resolved.tab : 'overview';
  return [tab, resolved.view, resolved.section, setTab];
}

export default function StudioPage() {
  const { toast } = useToast();
  const { isLoading, user } = useOSGate();
  const { activeProject, projects, setActiveProject, loading } = useProject();
  const modules = getProjectModules(activeProject?.settings);
  const progressState = useProjectProgress(activeProject?.id);
  const { progress, reload: reloadProgress } = progressState;
  // A project whose format has no phases (Notes) shows only the notes tabs; a link to a hidden tab lands on the Overview.
  const shown = visibleStudioTabs(progress);
  const tabs = ALL_TABS.filter((t) => shown.includes(t));
  const [tab, view, section, setTabRaw] = useTab(tabs);
  const tabListRef = useRef<HTMLDivElement>(null);
  const { ref: tabFadeRef, left: tabMoreLeft, right: tabMoreRight } = useEdgeFades<HTMLDivElement>();
  // One stable ref for the tab strip: an inline function is a new ref every render, which React detaches and re-attaches each time,
  // and the fade hook's setState then loops (React max update depth on Post › Cut review).
  const setTabList = useCallback((el: HTMLDivElement | null) => { tabListRef.current = el; tabFadeRef(el); }, [tabFadeRef]);
  // The project's pack shape (creative core B): the layers, tools and words its format, and any companion packs, show.
  // Until the formats load (or for a format not on the list) it is today's whole Studio, never less.
  const { formats } = useFormats();
  const projectType = activeProject?.project_type;
  const packs = activeProject?.settings?.packs;
  const shape = useMemo(() => shapeForProject(formats, projectType, packs), [formats, projectType, packs]);
  // The section the address is in, and its tools (lib/os/studio-sections.ts).
  const library = librarySections(progress, { distribution: modules.distribution, pitchBoard: (progressState.signals?.pitch_boards ?? 0) > 0 });
  const sections = visibleStudioSections(tabs, { library, shape });
  const current = studioSectionOf({ tab, view, section });
  const tools = sectionTools(current, { library, shape });
  const openTool = openSectionTool(tools, { tab, view, section });
  // Who is in which tab: Production names its own tool (production:<view>); every other tab names itself.
  const { updateToolPresence } = usePresence();
  // A post tool open in Post, or the story or world in Story, keeps its Production name (production:<view>), so its header still says who else is in it.
  const storyView = isStoryView(view) ? view : 'story';
  const here = tab === 'post' && isPostView(view) ? `production:${view}` : tab === 'story' && !section ? `production:${storyView}` : `studio:${tab}${section ? `:${section}` : ''}`;
  useEffect(() => {
    if (!activeProject || tab === 'production') return;
    void updateToolPresence(here);
    return () => { void updateToolPresence(null); };
  }, [tab, here, activeProject, updateToolPresence]);
  // The strip scrolls sideways on a narrow screen: the shared edge fade says which side still hides tabs (useEdgeFades above — scroll, resize, rotate, fonts, late tabs).
  // On a narrow screen the tab bar scrolls sideways; keep the open tab in view.
  useEffect(() => {
    // Only the tab strip scrolls sideways; scrollIntoView would also move the window (and with html's smooth scrolling,
    // pull the page down to the strip).
    const reveal = () => {
      const strip = tabListRef.current;
      const open = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!strip || !open) return;
      const s = strip.getBoundingClientRect(), o = open.getBoundingClientRect();
      if (o.left < s.left) strip.scrollLeft -= s.left - o.left;
      else if (o.right > s.right) strip.scrollLeft += o.right - s.right;
    };
    reveal();
    // Labels widen once the fonts load; place it again then.
    void document.fonts?.ready.then(reveal);
  }, [current, activeProject?.id]);
  const viewMode = useViewAs(activeProject?.id);
  // Tabs looked at before their phase, this visit ("Open it now").
  const [peeked, setPeeked] = useState<Set<TabId>>(new Set());
  // A link can name the project to open (?project=<id> — the world redirect,
  // a cut note in the script's margin): it opens that project, then leaves
  // the address, so the picker is never reverted by a reload. Read from the
  // address each render, so a link followed while already in the Studio
  // works too; an unknown id is a no-op. A cut link also opens its Post tab
  // even before its phase.
  const projectParam = new URLSearchParams(useLocationSearch()).get('project');
  useEffect(() => {
    const { apply, strip } = resolveProjectParam(projectParam, projects.map((x) => x.id), activeProject?.id, loading);
    if (!strip) return; // no param, or the project list has not arrived yet
    if (apply) {
      const p = projects.find((x) => x.id === apply);
      if (p) setActiveProject(p);
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('project');
    window.history.replaceState(null, '', url);
  }, [projectParam, projects, activeProject?.id, loading, setActiveProject]);
  const [linkedTab] = useState(() => {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search);
    return q.get('cut') ? (q.get('tab') as TabId | null) : null;
  });
  const resetPeeked = () => setPeeked(new Set(linkedTab ? [linkedTab] : []));
  useOnChange(activeProject?.id, resetPeeked);
  useOnChange(linkedTab, resetPeeked);
  const setTab = useCallback((t: TabId, v?: ProductionView, section?: StudioSection) => {
    setTabRaw(t, v, section);
    void reloadProgress();
  }, [setTabRaw, reloadProgress]);
  const navigate = useCallback((place: Place) => {
    if (place.kind !== 'studio' || !tabs.includes(place.tab)) return false;
    setTab(place.tab, place.view, place.section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  }, [setTab, tabs]);
  // A tab's lock, or its open section's (Story § Scenes, Library § Promos):
  // the section kept the phase lock its old tab had.
  const toolIdFor = (t: TabId, s?: StudioSection | null) => (s ? STUDIO_SECTION_TOOL[s] : undefined) ?? STUDIO_TAB_TOOL[t];
  const lockedTool = (t: TabId, s?: StudioSection | null) => {
    const id = toolIdFor(t, s);
    const state = id ? toolState(progress, id) : null;
    return state && !state.unlocked ? state : null;
  };
  // The post tools were never locked to a phase (VFX is planned in prep, dailies go to the editor during the shoot): opening one in Post does not lock it.
  const tabLock = tab === 'post' && isPostView(view) ? null : lockedTool(tab, section);
  const openToolId = toolIdFor(tab, section);
  // A section is locked where the tab it opens on is (Write: the story; Post);
  // a tool where its own phase is later (a Production view, Scenes, Promos).
  const sectionLock = (id: StudioSectionId) => {
    const home = sectionHome(id, shape, library);
    return home.tab === 'production' || peeked.has(home.tab) ? null : lockedTool(home.tab, home.section);
  };
  const toolLock = (t: SectionTool) => {
    if (t.tab === 'production' && t.view) {
      const id = PRODUCTION_VIEW_TOOL[t.view];
      const st = id ? toolState(progress, id) : null;
      return st && !st.unlocked ? st : null;
    }
    return t.section ? lockedTool(t.tab, t.section) : null;
  };
  // The rail shows once there is a project to work on (not over the picker or the outsider preview).
  const studioWaiting = useLoadingHold(isLoading || (loading && !activeProject));
  const [railPx, setRailPx] = useRailWidth();
  const [railLive, setRailLive] = useState<number | null>(null);
  const railShown = railLive ?? railPx;
  const hasRail = !!activeProject && !!user && !isLoading && !(activeProject.creator_id === user.id && viewMode === 'outsider');
  const goSection = (id: StudioSectionId) => { const h = sectionHome(id, shape, library); setTab(h.tab, h.view, h.section); };
  // A link to a tool this project's pack hides (a call sheet in a book, say) lands on its section's first tool the pack
  // shows, or Home; the tool's data is untouched, and adding a companion pack that shows it brings it back. A film format
  // (the whole Studio) never redirects, and a target that is itself hidden falls through to Home, so this cannot loop.
  const shaped = !isFullShape(shape);
  const addressKey = addressToolKey({ tab, view, section });
  const sectionShown = sections.includes(current);
  const hiddenHere = shaped && !!activeProject && (!sectionShown || (!!addressKey && !shapeShows(shape, addressKey)));
  let redirect: { tab: TabId; view?: ProductionView; section?: StudioSection } | null = null;
  if (hiddenHere) {
    const h = sectionShown ? sectionHome(current, shape, library) : null;
    const key = h ? addressToolKey({ tab: h.tab, view: h.view ?? null, section: h.section ?? null }) : null;
    redirect = h && (!key || shapeShows(shape, key)) ? h : { tab: 'overview' };
  }
  // One string per target, so the effect fires once per move, not on every render.
  const redirectKey = redirect ? `${redirect.tab}|${redirect.view ?? ''}|${redirect.section ?? ''}` : '';
  useEffect(() => {
    if (!redirectKey) return;
    const [t, v, sec] = redirectKey.split('|');
    setTabRaw(t as TabId, (v || undefined) as ProductionView | undefined, (sec || undefined) as StudioSection | undefined, true);
  }, [redirectKey, setTabRaw]);
  const goTool = (t: SectionTool) => setTab(t.tab, t.view, t.section);

  // The project's top needs for this viewer (Project Brain B2), reported by
  // <BrainIslandControls> from inside the Studio's data: they lead the
  // island's actions below, ahead of the route-static ones. Quiet (an empty
  // list) when the brain has nothing actionable for whoever is looking.
  const [brain, setBrain] = useState<BrainControl[]>([]);
  const tabIds = tabs.join(',');
  const shownTabs = useMemo(() => new Set(tabIds.split(',') as TabId[]), [tabIds]);

  usePillStage(
    activeProject
      ? {
          module: 'studio',
          // The pill and the Everything sheet already name the project; the page is the Studio (it used to say the project twice).
          title: 'Studio',
          accent: activeProject.accent_color || '#6366f1',
          fields: [{ label: 'Section', value: sectionLabel(current, shape), color: 'var(--accent)' }],
          // Brain next-ups are switching verbs and stay as jumps; waving a need
          // off lives on the brain strip where the need is read, tab-cycling is
          // gone (the Map, Caps+0, jumps by name), and Add a note lives on the
          // Overview's notes panel (owner, 2026-12-11: the island switches,
          // workflows control).
          // Why this? (owner default A, 2026-12-21): each need's second pill button says why it is offered.
          jumps: brain.flatMap((c) => [
            { id: c.id, label: c.label, onClick: () => { navigate(c.place); } },
            ...(c.why ? [{ id: `${c.id}:why`, label: 'Why this?', onClick: () => { toast(c.why!, 'info'); } }] : []),
          ]),
        }
      : null,
  );

  return (
    <PackShapeContext.Provider value={shape}>
    <div className={cx(s.page, page.main)}>
      <h1 className="sr-only">Studio{activeProject ? ` — ${activeProject.title}` : ''}</h1>
      <GrainOverlay />
      <div className={page.stickyHead}>

      {activeProject && (
        <nav className={page.tabs} aria-label="Studio sections">
          <div ref={setTabList} className={page.tabList} role="tablist" aria-label="Studio sections" data-more-left={tabMoreLeft || undefined} data-more-right={tabMoreRight || undefined}>
            {sections.map((id) => {
              const lock = sectionLock(id);
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={current === id}
                  className={cx(page.tab, current === id && page.tabOn)}
                  onClick={() => goSection(id)}
                >
                  <SectionIcon id={id} /> {sectionLabel(id, shape)}
                  {lock && (
                    <>
                      <Lock size={12} aria-hidden style={{ opacity: 0.7 }} />
                      <span className="sr-only">(opens in {lock.phaseLabel})</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
      </div>

      <div className={page.frame} data-rail={hasRail || undefined} data-rail-mode={railMode(railShown)} style={{ '--rail-w': `${railShown}px` } as React.CSSProperties}>
      {hasRail && <RailToggle closed={railPx === 0} onToggle={() => setRailPx(railPx === 0 ? RAIL_DEFAULT : 0)} />}
      {hasRail && railPx !== 0 && <RailHandle width={railPx} onWidth={setRailPx} onLive={setRailLive} />}
      {hasRail && (
        <SectionRail
          sections={sections}
          current={current}
          onSection={goSection}
          projectId={activeProject?.id}
          lockOf={sectionLock}
          tools={tools}
          openTool={openTool}
          onTool={goTool}
          toolLockOf={toolLock}
          stage={(() => {
            const life = progressState.signals && progress ? lifecycleOf(progressState.signals, progress, localDay()) : null;
            const band = life?.spine.find((b) => b.state === 'current');
            return band ? { section: band.id, label: band.subLabel ?? band.label, done: band.done, total: band.total } : null;
          })()}
        />
      )}
      <div className={page.content}>
        {studioWaiting ? (
          <div className={s.stack} aria-busy="true">
            <Skeleton height={40} width={280} radius="sm" />
            <SkeletonList label="Loading the Studio" rows={3} height={56} gap={12} />
          </div>
        ) : !activeProject || !user ? (
          <div className={page.empty}>
            <div className={s.eyebrow}>Studio</div>
            <h1 className={s.title}>{projects.length ? 'Choose a project' : 'Start a project'}</h1>
            <p className={s.subtitle} style={{ margin: '8px auto 0' }}>
              The Studio works on one production at a time — its story, library, schedule and share link.
            </p>
            <Link href="/projects" className={s.btnPrimary} style={{ marginTop: 20 }}>{projects.length ? 'Your projects' : 'Create a project'}</Link>
          </div>
        ) : (
          activeProject.creator_id === user.id && viewMode === 'outsider' ? <OutsiderPreview projectId={activeProject.id} /> :
          <StudioBrainNeedProvider value={(() => { const c = brain.find((b) => b.need); return c ? { control: c, isOwner: activeProject.creator_id === user.id } : null; })()}><StudioProvider key={activeProject.id} project={activeProject} userId={user.id} onNavigate={(t, v) => navigate({ kind: 'studio', tab: t, view: v })}>
            <BrainIslandControls shownTabs={shownTabs} onControls={setBrain} />
            <ProgressContext.Provider value={progressState}>
              <StudioBreadcrumb section={current} tool={openTool} onSection={goSection} project={{ id: activeProject.id, title: activeProject.title }} />
              <SectionToolStrip section={current} tools={tools} openTool={openTool} onTool={goTool} projectId={activeProject.id} />
              <div role="tabpanel" aria-label={openTool ? `${sectionLabel(current, shape)}: ${openTool.label}` : sectionLabel(current, shape)}>
                {tabLock && !peeked.has(tab) ? (
                  <LockedTool
                    tool={tabLock}
                    accent={activeProject.accent_color}
                    projectId={activeProject.id}
                    isOwner={activeProject.creator_id === user.id}
                    onNavigate={navigate}
                    onOpen={() => setPeeked((prev) => new Set(prev).add(tab))}
                    onShowPhase={() => setTab('overview')}
                  />
                ) : hiddenHere || (progressState.loading && !['overview', 'library', 'share'].includes(tab)) ? (
                  // A tool this project's pack hides is not opened while the address moves on (no flash, no read).
                  // Until the format's rules arrive, a tab a notes project hides is not opened (no flash of Production).
                  tabLoading()
                ) : (
                  <>
                    {openToolId && !(tab === 'post' && isPostView(view)) && <ToolIntro tool={toolState(progress, openToolId)} />}
                    <ToolHereContext.Provider value={`studio:${tab}`}>
                    <ToolFindProvider key={`${tab}:${section ?? ''}:${view ?? ''}`}>
                    {tab === 'overview' && <OverviewTab onOpen={setTab} onNavigate={navigate} />}
                    {tab === 'story' && <StoryTab view={storyView} section={section === 'characters' || section === 'scenes' ? section : null} onView={(v) => setTabRaw('story', v)} onSection={(s) => setTabRaw('story', undefined, s ?? undefined)} onNavigate={navigate} />}
                    {tab === 'library' && section !== 'promos' && <LibraryTab section={section} sections={library.filter((x) => x !== 'promos')} onSection={(s) => setTabRaw('library', undefined, s)} />}
                    {tab === 'library' && section === 'promos' && <PromosTab />}
                    {tab === 'production' && section === 'print' && <PrintSuite />}
                    {tab === 'production' && section !== 'print' && <ProductionTab view={view ?? 'readiness'} title={sectionLabel(current, shape)} onView={(v) => setTabRaw('production', v)} onNavigate={navigate} />}
                    {tab === 'post' && <PostTab onNavigate={navigate} tool={isPostView(view) ? view : null} onTool={(v) => setTabRaw('post', v ?? undefined)} />}
                    {tab === 'share' && <ShareTab />}
                    </ToolFindProvider>
                    </ToolHereContext.Provider>
                  </>
                )}
              </div>
            </ProgressContext.Provider>
          </StudioProvider></StudioBrainNeedProvider>
        )}
      </div>
      </div>
    </div>
    </PackShapeContext.Provider>
  );
}
