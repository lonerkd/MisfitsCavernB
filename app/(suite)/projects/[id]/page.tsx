'use client';

import { firstNeedAhead } from '@/lib/brain/ahead';
import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import { KeepOffline } from '@/components/projects/KeepOffline';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import GrainOverlay from '@/components/ui/GrainOverlay';
import { useToast } from '@/components/ui/Toast';
import { useInPane, projectPairSearch } from '@/lib/split/pane';
import { readPartner } from '@/lib/split/pair';
import { Columns2 } from 'lucide-react';
import { useScrollToHash } from '@/lib/util/scrollToHash';
import { tint } from '@/lib/util/color';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { TwoPanesOffer } from '@/components/projects/TwoPanesOffer';
import { updateProjectVisibility } from '@/lib/supabase/projects';
import { PhaseGateHistory } from '@/components/path/PhaseGateHistory';
import { phaseIndexIn, useProject, useCurrentUser } from '@/lib/os';
import { findFormat, formatPhases, useFormats } from '@/lib/formats/formats';
import { getProjectModules } from '@/lib/types/settings';
import { useGuidance } from '@/lib/guides/useGuidance';
import { setProjectGuidanceOff } from '@/lib/supabase/progress';
import { useOnlinePresence } from '@/lib/hooks/usePresence';
import { HereLine } from '@/components/studio/HereLine';
import { useProjectProgress } from '@/lib/hooks/useProjectProgress';
import { useProjectBrief, useCanShape } from '@/lib/brief';
import { PhasePanel } from '@/components/progress/PhasePanel';
import { PathPanel } from '@/components/path/PathPanel';
import { NextPress } from '@/components/progress/NextPress';
import { lifecycleOf } from '@/lib/os/lifecycle';
import { deadlineCandidate } from '@/lib/os/next-arbitration';
import { localDay } from '@/lib/writing/core';
import { ViewAsSwitch, ViewAsBanner, OutsiderPreview } from '@/components/projects/ViewAs';
import { AnnouncementBox } from '@/components/projects/AnnouncementBox';
import { useViewAs, effectiveOwner } from '@/lib/os/viewAs';
import { LoglineEditor } from '@/components/progress/LoglineEditor';
import { LogoEditor } from '@/components/progress/LogoEditor';
import { DeptWindow, ScriptPreview, AssetPreview, CrewPreview, TimelinePreview, PortfolioPreview, DistributionPreview } from '@/components/projects/hub/DeptWindow';
import { useProjectHubData } from '@/components/projects/hub/useProjectHubData';
import { ProjectCavern } from '@/components/projects/hub/ProjectCavern';
import { useProjectBrain } from '@/components/projects/hub/useProjectBrain';
import { useGuideView } from '@/components/guides/useGuideView';
import { HubTopBar } from '@/components/projects/hub/HubTopBar';
import { VisibilityPicker } from '@/components/projects/hub/VisibilityPicker';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { PanelLoading } from '@/components/ui/Loading';
import { CavernSkeleton, ProjectHubSkeleton } from '@/components/projects/hub/ProjectHubSkeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import { whyNow } from '@/lib/guides/engine';

// The island controls are deck furniture, not first paint (the Studio page
// loads its brain controls the same way).
const HubIslandControls = lazyPanel(() => import('@/components/projects/hub/HubIslandControls').then((m) => m.HubIslandControls), { silent: true });
// Production Management sits at the foot of the hub, below the cavern, the
// panels and the department windows, and it is the heaviest single piece
// the page used to ship up front (tasks, deals, festivals, mentions). It
// loads on demand behind a frosted placeholder in its own shape, so the
// hub's first paint carries the project, not its office.
// The map (creative core F) sits below the fold, after the Path, so it loads on its own and adds nothing to the first paint.
// Lazy, with its flag check inside: the agents code stays out of the hub's first load.
const ProjectAgentsPanel = lazyPanel(() => import('@/components/projects/hub/ProjectAgentsPanel').then((m) => m.ProjectAgentsPanel));
const ProjectPathMap = lazyPanel(() => import('@/components/path/ProjectPathMap').then((m) => m.ProjectPathMap));

const ProductionManager = lazyPanel(() => import('@/components/projects/hub/ProductionManager').then((m) => m.ProductionManager), {
    loading: () => (
      <div style={{ marginTop: 40 }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', marginBottom: 12 }}>Production Management</div>
        <div style={{ background: 'var(--glass)', border: '1px solid rgba(var(--ink-rgb), 0.06)', borderRadius: 14 }}>
          <PanelLoading label="Loading production management" minHeight={160} />
        </div>
      </div>
    )
});

// ─── Main page ───────────────────────────────────────────────────────────────

export default function ProjectHubPage() {
  const { toast } = useToast();
  const params = useParams();
  const inPane = useInPane();
  const id = String(params.id);
  const { refreshProject } = useProject();

  const { project: realProject, setProject: setRealProject, loading, counts, milestones, portfolioPieces, crewTeam } =
    useProjectHubData(id, toast);
  const onlineIds = useOnlinePresence(realProject ? 'me' : null);
  const progressState = useProjectProgress(id);
  const briefFormat = progressState.signals?.project_type ?? null;
  const brief = useProjectBrief(realProject ? id : null, briefFormat, progressState.progress?.current.id ?? null);
  const canShape = useCanShape(realProject ? id : null, !!realProject?.isOwner);
  const { formats } = useFormats();
  const me = useCurrentUser().user;

  const viewMode = useViewAs(id);
  const project = realProject;
  const phone = usePhoneLayout();

  // The project brain (B3): the guide computed the same way the Path panel
  // computes it, and the one needs-read over the project — the cavern above
  // the stat sections is drawn from it, so the hub's picture and the brain's
  // other surfaces can never disagree.
  const guideStructure = typeof brief.answers.structure === 'string' ? brief.answers.structure : null;
  const ownerSoFar = realProject ? effectiveOwner(realProject.isOwner, viewMode) : false;
  const guideView = useGuideView(id, progressState.signals, {
    isOwner: ownerSoFar, format: briefFormat, structure: guideStructure,
    userId: me?.id ?? null, role: me?.role ?? null,
  });
  // WF-1: the project's own guidance switch, and this viewer's resolved
  // state over it — the brief's nudges, the guide panel and the brain's
  // pushes all read the same state.
  const projectGuidanceOff = project?.settings?.guidanceOff === true;
  const guidance = useGuidance(id, projectGuidanceOff);
  const flipProjectGuidance = (off: boolean) => {
    void setProjectGuidanceOff(id, off)
      .then(() => refreshProject(id))
      .catch(() => toast('Could not save that, so the guidance stays as it was. Try again.', 'error'));
  };
  const brain = useProjectBrain(id, {
    guidanceOff: projectGuidanceOff,
    stage: progressState.signals && progressState.progress ? lifecycleOf(progressState.signals, progressState.progress, localDay())?.stage ?? null : null,
    isOwner: ownerSoFar,
    viewer: { userId: me?.id ?? null, isOwner: ownerSoFar, role: me?.role ?? null },
    extras: {
      brief: { questions: brief.questions, answers: brief.answers, format: briefFormat },
      guide: guideView.view,
    },
    // The brief and the guide land a moment after the page: read once they are in, not once before and again after.
    ready: !!realProject && !progressState.loading && !brief.loading && guideView.loaded && guideView.progressLoaded,
    extrasKey: `${brief.loading ? 'loading' : 'ready'}|${JSON.stringify(brief.answers)}|${guideView.view ? `${guideView.view.totals.done}/${guideView.view.totals.total}` : 'noguide'}`,
  });
  const brainWaiting = useLoadingHold(brain.loading && !brain.rooms);
  // The sections draw after the project loads, so a #brief / #production link is scrolled to once they are there.
  useScrollToHash(!loading && !!realProject);

  if (loading || !project) return <ProjectHubSkeleton />;

  // A real owner previewing as someone else: an outsider sees nothing; crew see the crew's controls.
  if (project.isOwner && viewMode === 'outsider') return <OutsiderPreview projectId={id} />;
  const ownerView = effectiveOwner(project.isOwner, viewMode);
  const isRealProject = true;
  const team = crewTeam.map(m => ({ ...m, online: onlineIds.has(m.id) }));
  const onlineCount = team.filter(m => m.online).length;

  // The phase panel re-reads the project after a phase or format change; the header follows it.
  const format = findFormat(formats, project.type);
  const typePhases = progressState.progress?.phases ?? formatPhases(format);
  const typePhaseIdx = progressState.progress?.currentIndex ?? phaseIndexIn(format?.rules, project.phase);
  const modules = getProjectModules(project.settings);

  const changeVisibility = async (v: 'private' | 'team' | 'link' | 'public') => {
    try {
      const shareUrl = await updateProjectVisibility(id, v);
      setRealProject(p => p ? { ...p, visibility: v, shareUrl: shareUrl || p.shareUrl } : p);
      const msg = v === 'private' ? 'Project is now private (you only).'
        : v === 'team' ? 'Project is now team-only.'
        : v === 'link' ? 'Anyone with the link can now view this project.'
        : 'Project is now public.';
      toast(msg, 'success');
      refreshProject(id);
    } catch (e: any) {
      toast(e?.message || 'Could not change who can see it. Try again.', 'error');
    }
  };

  const copyShareLink = async () => {
    if (!project.shareUrl) { toast('Share link is not ready yet.', 'error'); return; }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${project.shareUrl}`);
      toast('Share link copied.', 'success');
    } catch {
      toast('Could not copy. Copy the link yourself: ' + window.location.origin + project.shareUrl, 'info');
    }
  };

  // One Next slot (§6.4): deadline > guide > lifecycle, brain also-open. The Path below keeps guide/brief detail without a second headline.
  const nextPressSlot = (isRealProject && progressState.signals && progressState.progress && !guidance.state.off
          && guideView.loaded && guideView.progressLoaded && (
          <div style={{ marginBottom: 16 }}>
            <NextPress projectId={id} signals={progressState.signals} progress={progressState.progress}
              accent={project.accent || 'var(--accent)'}
              guide={me?.id && !guideView.progress.hidden && guideView.profile && guideView.view?.next
                ? { label: guideView.view.next.title, hint: guideView.view.next.text.do, place: guideView.view.next.place,
                    // Why this step now, then the tip at the depth the person chose (BACKLOG 3.57, support).
                    detail: [whyNow(guideView.view), guideView.view.next.text.tip].filter(Boolean).join(' ') }
                : null}
              brain={(() => { const need = firstNeedAhead(brain.next.items, project.phase); return need ? { label: need.detail, place: need.place } : null; })()} />
          </div>
        ));
  const nextPressShown = !!nextPressSlot;

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', overflow: 'hidden' }}>
      <GrainOverlay />

      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, height: '50dvh', pointerEvents: 'none', zIndex: 0,
        background: `radial-gradient(ellipse at 50% -20%, ${tint(project.accent || 'var(--accent)', 4)} 0%, transparent 65%)`,
      }} />

      {/* Back, title and project live in the island; the top strip is status
          only. The owner's controls sit in the office section at the foot of
          the hub — the admin stack used to open the page (owner, Nov 26). */}
      <HubTopBar
        onlineCount={onlineCount}
        tasks={counts.tasks}
        tasksDone={counts.tasksDone}
      />

      <div className="mc-project-body" style={{ padding: '28px 28px calc(var(--taskbar-height, 70px) + 44px)', position: 'relative', zIndex: 1 }}>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DUR.slower, ease: EASE_EXPO }}
          style={{ marginBottom: 24 }}
        >
          <TwoPanesOffer projectId={id} phase={progressState.progress?.current.id ?? project.phase} />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
            {/* On a phone the split is one full-width pane at a time, switched at the thumb — a real entry, not a squeeze. */}
            {!inPane && (
              <Link href={`/split${projectPairSearch(id, progressState.progress?.current.id ?? project.phase, readPartner(id))}`} title="The project in one pane, the tool this phase works in beside it. Tools you open from the toolkit come up beside the project."
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '6px 12px', borderRadius: 9999, border: '1px solid rgba(var(--ink-rgb), 0.12)', color: 'var(--fg-strong)', textDecoration: 'none' }}>
                <Columns2 size={14} aria-hidden /> Two panes
              </Link>
            )}
            {me?.id && <KeepOffline projectId={id} userId={me.id} />}
          </div>
          <h1 style={{ fontFamily: 'var(--display)', fontSize: project.title.length > 60 ? 'clamp(1.8rem, 5vw, 3.2rem)' : 'clamp(2.6rem, 7vw, 4.4rem)', overflowWrap: 'anywhere', fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1, color: 'var(--fg-strong)', margin: 0 }}>{project.title}</h1>
          <HereLine tool="project" />
          <LoglineEditor
            projectId={id}
            value={project.description}
            isOwner={ownerView}
            onSaved={(logline) => setRealProject(p => p ? { ...p, description: logline } : p)}
          />
        </motion.div>

        {/* On a phone the seven room cards would push the one thing to do below the fold, so the Next press goes first (3.83). */}
        {phone.phone && nextPressSlot}

        {/* The project's cavern leads the page (owner decision, Nov 26 2026: above the stat sections; and Dec 4 2026: above
            the phase, brief and guide panels too): what needs this viewer first, the tracking below it, as Home does. */}
        {brainWaiting && <CavernSkeleton phone={phone.phone} />}
        {brain.rooms && brain.read && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, duration: DUR.slower, ease: EASE_EXPO }} style={{ marginBottom: 24 }}>
            <ProjectCavern
              projectId={id} rooms={brain.rooms} next={brain.next} blockedScenes={brain.read.blockedScenes} accent={project.color} hideAlsoOpen={nextPressShown}
              onDismiss={(need) => { brain.dismiss(need.id).catch(() => toast('Could not save that dismissal, so the need stays for now. Try again.', 'error')); }}
              isOwner={ownerSoFar}
              offers={brain.suggestions}
              onDismissOffer={(o) => { brain.dismiss(o.id).catch(() => toast('Could not save that dismissal, so the offer stays for now. Try again.', 'error')); }}
              setAside={brain.decisions.filter((d) => d.decision === 'dismissed').map((d) => ({
                id: d.need_id,
                label: brain.read?.needs.find((n) => n.id === d.need_id)?.detail ?? (d.need_id.startsWith('stripboard:') ? 'A first board' : d.need_id.startsWith('breakdown:') ? `Tag ${d.need_id.slice(10)}` : d.need_id),
              }))}
              onRestore={(id) => { brain.clearDecision(id).catch(() => toast('Could not take that back. Try again.', 'error')); }}
            />
          </motion.div>
        )}

        {!phone.phone && nextPressSlot}

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: DUR.slower, ease: EASE_EXPO }}
          style={{ marginBottom: 24 }}
        >
          <PhasePanel projectId={id} state={progressState} isOwner={ownerView} accent={project.accent || 'var(--accent)'}
            onFormatChanged={(type) => { setRealProject(p => p ? { ...p, type } : p); refreshProject(id); }} />
        </motion.div>

        {/* The Path (BACKLOG 3.57): the Brief and the Guide as one panel, led by the one step to take now (the shoot day's own
            when a call sheet is dated today), with the whole path and the brief a tap away. */}
        {isRealProject && progressState.signals && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: DUR.slower, ease: EASE_EXPO }} style={{ marginBottom: 24 }}>
            <PathPanel projectId={id} signals={progressState.signals} isOwner={ownerView} format={briefFormat}
              structure={typeof brief.answers.structure === 'string' ? brief.answers.structure : null}
              accent={project.accent || 'var(--accent)'} userId={me?.id ?? null} role={me?.role ?? null}
              projectOff={projectGuidanceOff} onProjectOff={ownerView ? flipProjectGuidance : undefined}
              brief={brief} projectTitle={project.title} phase={progressState.progress?.current.id ?? null}
              canEdit={canShape} guidanceOff={guidance.state.off}
              hideNextHeadline={!!(progressState.signals && deadlineCandidate(progressState.signals, localDay()))
                || !!(me?.id && !guideView.progress.hidden && guideView.profile && guideView.view?.next)} />
          </motion.div>
        )}

        {/* The map (creative core F, 3.80): the same path drawn as a place, stages as regions and milestones as places, with the
            tools each stage opens. A project with no stages draws none. The pack lens is the format's Studio shape with its
            companion packs (creative core B): a pack not shot on a set sees no set tools unless Film is added beside it. */}
        {isRealProject && progressState.progress?.phased && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: DUR.slower, ease: EASE_EXPO }} style={{ marginBottom: 24 }}>
            <ProjectPathMap projectId={id} progress={progressState.progress} accent={project.accent || 'var(--accent)'}
              projectType={progressState.signals?.project_type} packs={progressState.signals?.packs} />
          </motion.div>
        )}

        {isRealProject && <PhaseGateHistory projectId={id} />}

        {/* The brain's next-ups on the island (Dec 3 2026): the hub can open
            every fix place, so the needs the Studio deck must refuse are
            offered here. Renders nothing; publishes only while the brain
            has something for this viewer. */}
        <HubIslandControls projectId={id} title={project.title} accent={project.color} next={brain.next} suggestions={brain.suggestions} isOwner={ownerSoFar} />

        {/*
          Grid layout — control room:
          ┌─────────────────┬──────────────┐
          │  ScriptOS (2×)  │  Studio      │  row 1
          ├────────┬────────┤              │
          │  Crew  │ Sched  ├──────────────┤  row 2
          └────────┴────────┴──────────────┘

          Actually let's do a clean responsive grid:
          Top row:   [ScriptOS large] [Studio]
          Mid row:   [Crew] [Timeline] [Portfolio]
        */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>

          {modules.scriptos && (
            <DeptWindow
              title="ScriptOS"
              tag="Screenplay"
              color="var(--accent)"
              href="/editor"
              delay={0.05}
              stats={[
                { label: 'Pages', value: counts.pages },
                { label: 'Scripts', value: counts.scripts },
              ]}
              preview={<ScriptPreview pages={counts.pages} scripts={counts.scripts} scenes={counts.scenes} />}
            />
          )}

          {modules.studio && (
            <DeptWindow
              title="Studio"
              tag="Assets"
              color="var(--studio-color)"
              href="/studio"
              delay={0.1}
              stats={[
                { label: 'References', value: counts.concepts },
                { label: 'Scenes',   value: counts.scenes },
              ]}
              preview={<AssetPreview concepts={counts.concepts} scenes={counts.scenes} />}
            />
          )}

          {modules.lounge && (
            <DeptWindow
              title="Lounge"
              tag="Crew"
              color="var(--ok)"
              href="/lounge"
              delay={0.15}
              stats={[
                { label: 'Crew',  value: counts.crew },
                { label: 'Tasks', value: `${counts.tasksDone}/${counts.tasks}` },
              ]}
              preview={<CrewPreview team={team} />}
            />
          )}

          <DeptWindow
            title="Timeline"
            tag="Schedule"
            color="var(--warn)"
            href="#production"
            delay={0.2}
            stats={[
              { label: 'Timeline', value: counts.timeline },
              { label: 'Budget', value: counts.budget > 0 ? `$${(counts.budget / 1000).toFixed(1)}k` : '$0' },
            ]}
            preview={<TimelinePreview deadline={project.deadline} milestones={milestones} />}
          />

          {modules.portfolio && (
            <DeptWindow
              title="Portfolio"
              tag="Showcase"
              color="var(--jobs-color)"
              href="/portfolio"
              delay={0.25}
              stats={[
                { label: 'Phase', value: typePhases[typePhaseIdx].abbr },
                { label: 'Type',  value: project.type },
              ]}
              preview={<PortfolioPreview pieces={portfolioPieces} />}
            />
          )}

          {modules.distribution && (
            <DeptWindow
              title="Distribution"
              tag="Launch"
              color="#ec4899"
              href="/studio?tab=library&section=promos"
              delay={0.3}
              stats={[
                { label: 'Festivals', value: counts.festivalsSubmitted },
                { label: 'Accepted', value: counts.festivalsAccepted },
                { label: 'Campaigns', value: counts.campaigns },
              ]}
              preview={<DistributionPreview submitted={counts.festivalsSubmitted} accepted={counts.festivalsAccepted} campaigns={counts.campaigns} />}
            />
          )}

        </div>

        {/* The owner's controls, grouped at the foot of the hub: the page
            opens on the project itself, not its admin (owner, Nov 26 2026). */}
        {project.isOwner && (
          <div style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <ViewAsSwitch projectId={id} />
            <ViewAsBanner projectId={id} />
          </div>
        )}
        {ownerView && (
          <section aria-label="Project office" style={{ marginBottom: 24, background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 20, padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: 0 }}>Project office</h2>
            <VisibilityPicker
              visibility={project.visibility}
              onVisibilityChange={changeVisibility}
              onCopyShareLink={copyShareLink}
            />
            <LogoEditor
              projectId={id}
              value={project.logoUrl ?? null}
              onSaved={(logoUrl) => { setRealProject(p => p ? { ...p, logoUrl } : p); refreshProject(id); }}
            />
            <ProjectAgentsPanel projectId={id} />
            {me?.id && <AnnouncementBox projectId={id} projectTitle={project.title} userId={me.id} />}
            <Link href={`/projects/${id}/changes`} style={{ fontSize: 13, color: 'var(--fg)', textDecoration: 'underline', textUnderlineOffset: 3, alignSelf: 'flex-start' }}>
              See what changed in this project
            </Link>
          </section>
        )}

        {isRealProject && <div id="production" />}
        {isRealProject && <ProductionManager projectId={id} projectTitle={project.title} accent={project.color} rawAccent={project.accent} isOwner={ownerView} visibility={project.visibility} canPitch={progressState.progress?.phased !== false || (progressState.signals?.pitch_boards ?? 0) > 0} />}
      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
    </div>
  );
}


