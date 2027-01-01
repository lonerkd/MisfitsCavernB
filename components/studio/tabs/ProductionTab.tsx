'use client';

import Link from 'next/link';
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { AlertTriangle, AudioWaveform, Music2, BookOpen, Calendar, CalendarDays, Camera, Car, ChefHat, ChevronRight, ClipboardList, Clapperboard, ClipboardCheck, Cloud, DollarSign, Eye, FileCheck, FileCheck2, FileText, HardDrive, Images, Lock, Send, ShieldAlert, UsersRound, MapPin, MessageCircle, Mic, Palette, Receipt, Shield, Shirt, Sparkles, Star, Tags, Users, Wrench } from 'lucide-react';
import { recentServerSnapshot, recentSnapshot, recordRecent, subscribeRecent } from '@/lib/studio/recent-tools';
import { useMyCapabilities, useMyRole } from '@/lib/roles/capabilities';
import { YourWorkflow } from '../production/YourWorkflow';
import { OwnLeadContext, ProductionLead } from '../production/ProductionLead';
import { openableViews, toolkitFor } from '@/lib/roles/toolkit';
import { useCrafts } from '@/lib/crafts/crafts';
import { PRODUCTION_GROUPS, PRODUCTION_VIEW_GROUP, isPostView, isStoryView, PRODUCTION_VIEW_LABELS, PRODUCTION_VIEW_TOOL, type ProductionGroup, toolState, type Place, type ProductionView } from '@/lib/os/progress';
import { LockedTool, useProgressContext } from '@/components/progress/LockedTool';
import { ToolIntro } from '@/components/progress/ToolIntro';
import { ToolGuidance } from '@/components/guides/ToolGuidance';
import { useProjectCrew } from '../production/useProjectCrew';
import { recordKindOfView } from '@/lib/studio/records-print';
import { useStudio } from '../StudioContext';
import { ErrorBar } from '../ui';
import { StaleCopyBanner } from '../StaleCopyBanner';
import { ToolHeader, ToolActionsContext, UnderTabHeaderContext, ShownToolTitleContext } from '../ToolHeader';
import { ToolFindProvider, ToolHereContext } from '../toolFind';
import { usePresence } from '@/lib/os/PresenceContext';
import type { CrewRow } from '../production/CrewView';
import s from '../studio.module.css';
import { PanelLoading } from '@/components/ui/Loading';
import { TabStrip } from '@/components/ui/TabStrip';
import { usePackShape } from '../StudioSections';
import { shapeShows, toolLabel, viewToolKey } from '@/lib/os/studio-sections';

// Each view's code loads when it's opened (the stripboard, money and On Set are
// heavy; a phone on set shouldn't download the budget to see the call sheet).
const viewLoading = () => <PanelLoading />;
const ScheduleView = lazyPanel(() => import('../production/ScheduleView').then((m) => m.ScheduleView), { loading: viewLoading });
const BreakdownView = lazyPanel(() => import('../production/BreakdownView').then((m) => m.BreakdownView), { loading: viewLoading });
const ReadinessView = lazyPanel(() => import('../production/ReadinessView').then((m) => m.ReadinessView), { loading: viewLoading });
const LocationsView = lazyPanel(() => import('../production/LocationsView').then((m) => m.LocationsView), { loading: viewLoading });
const MoneyView = lazyPanel(() => import('../production/MoneyView').then((m) => m.MoneyView), { loading: viewLoading });
const PaperworkView = lazyPanel(() => import('../production/PaperworkView').then((m) => m.PaperworkView), { loading: viewLoading });
const OnSetView = lazyPanel(() => import('../production/OnSetView').then((m) => m.OnSetView), { loading: viewLoading });
const ContinuityView = lazyPanel(() => import('../production/ContinuityView').then((m) => m.ContinuityView), { loading: viewLoading });
const ShotListView = lazyPanel(() => import('../production/ShotListView').then((m) => m.ShotListView), { loading: viewLoading });
const CrewView = lazyPanel(() => import('../production/CrewView').then((m) => m.CrewView), { loading: viewLoading });
const ProductionReportView = lazyPanel(() => import('../production/ProductionReportView').then((m) => m.ProductionReportView), { loading: viewLoading });
const WeatherView = lazyPanel(() => import('../production/WeatherView').then((m) => m.WeatherView), { loading: viewLoading });
const CateringView = lazyPanel(() => import('../production/CateringView').then((m) => m.CateringView), { loading: viewLoading });
const SafetyView = lazyPanel(() => import('../production/SafetyView').then((m) => m.SafetyView), { loading: viewLoading });
const PropsView = lazyPanel(() => import('../production/PropsView').then((m) => m.PropsView), { loading: viewLoading });
const DoodView = lazyPanel(() => import('../production/DoodView').then((m) => m.DoodView), { loading: viewLoading });
const ClaimsView = lazyPanel(() => import('../production/ClaimsView').then((m) => m.ClaimsView), { loading: viewLoading });
const ExtrasView = lazyPanel(() => import('../production/ExtrasView').then((m) => m.ExtrasView), { loading: viewLoading });
const PrintRecordsButton = lazyPanel(() => import('../production/PrintRecordsButton').then((m) => m.PrintRecordsButton), { loading: () => null });
const StillsView = lazyPanel(() => import('../production/StillsView').then((m) => m.StillsView), { loading: viewLoading });
const MakeupView = lazyPanel(() => import('../production/MakeupView').then((m) => m.MakeupView), { loading: viewLoading });
const MediaOffloadView = lazyPanel(() => import('../production/MediaOffloadView').then((m) => m.MediaOffloadView), { loading: viewLoading });
const PoView = lazyPanel(() => import('../production/PoView').then((m) => m.PoView), { loading: viewLoading });
const ScriptSupView = lazyPanel(() => import('../production/ScriptSupView').then((m) => m.ScriptSupView), { loading: viewLoading });
const PermitView = lazyPanel(() => import('../production/PermitView').then((m) => m.PermitView), { loading: viewLoading });
const CostumeView = lazyPanel(() => import('../production/CostumeView').then((m) => m.CostumeView), { loading: viewLoading });
const SoundReportView = lazyPanel(() => import('../production/SoundReportView').then((m) => m.SoundReportView), { loading: viewLoading });
const CameraReportView = lazyPanel(() => import('../production/CameraReportView').then((m) => m.CameraReportView), { loading: viewLoading });
const RiskRegisterView = lazyPanel(() => import('../production/RiskRegisterView').then((m) => m.RiskRegisterView), { loading: viewLoading });
const DirectorNotebookView = lazyPanel(() => import('../production/DirectorNotebookView').then((m) => m.DirectorNotebookView), { loading: viewLoading });
const RevisionsView = lazyPanel(() => import('../production/RevisionsView').then((m) => m.RevisionsView), { loading: viewLoading });
const ScoutView = lazyPanel(() => import('../production/ScoutView').then((m) => m.ScoutView), { loading: viewLoading });
const RehearsalView = lazyPanel(() => import('../production/RehearsalView').then((m) => m.RehearsalView), { loading: viewLoading });
const GearView = lazyPanel(() => import('../production/GearView').then((m) => m.GearView), { loading: viewLoading });
const CommsView = lazyPanel(() => import('../production/CommsView').then((m) => m.CommsView), { loading: viewLoading });
const CastBreakdownView = lazyPanel(() => import('../production/CastBreakdownView').then((m) => m.CastBreakdownView), { loading: viewLoading });
const TransportView = lazyPanel(() => import('../production/TransportView').then((m) => m.TransportView), { loading: viewLoading });

type View = ProductionView;
export const VIEWS: Array<{ id: View; label: string; icon: React.ReactNode; group: ProductionGroup }> = [
  { id: 'story', label: PRODUCTION_VIEW_LABELS.story, icon: <BookOpen size={12} />, group: PRODUCTION_VIEW_GROUP.story },
  { id: 'world', label: PRODUCTION_VIEW_LABELS.world, icon: <BookOpen size={12} />, group: PRODUCTION_VIEW_GROUP.world },
  { id: 'revisions', label: PRODUCTION_VIEW_LABELS.revisions, icon: <FileText size={12} />, group: PRODUCTION_VIEW_GROUP.revisions },
  { id: 'director', label: PRODUCTION_VIEW_LABELS.director, icon: <Clapperboard size={12} />, group: PRODUCTION_VIEW_GROUP.director },
  { id: 'breakdown', label: PRODUCTION_VIEW_LABELS.breakdown, icon: <Tags size={12} />, group: PRODUCTION_VIEW_GROUP.breakdown },
  { id: 'readiness', label: PRODUCTION_VIEW_LABELS.readiness, icon: <ClipboardCheck size={12} />, group: PRODUCTION_VIEW_GROUP.readiness },
  { id: 'continuity', label: PRODUCTION_VIEW_LABELS.continuity, icon: <Eye size={12} />, group: PRODUCTION_VIEW_GROUP.continuity },
  { id: 'shots', label: PRODUCTION_VIEW_LABELS.shots, icon: <Camera size={12} />, group: PRODUCTION_VIEW_GROUP.shots },
  { id: 'schedule', label: PRODUCTION_VIEW_LABELS.schedule, icon: <Calendar size={12} />, group: PRODUCTION_VIEW_GROUP.schedule },
  { id: 'dood', label: PRODUCTION_VIEW_LABELS.dood, icon: <Calendar size={12} />, group: PRODUCTION_VIEW_GROUP.dood },
  { id: 'locations', label: PRODUCTION_VIEW_LABELS.locations, icon: <MapPin size={12} />, group: PRODUCTION_VIEW_GROUP.locations },
  { id: 'scout', label: PRODUCTION_VIEW_LABELS.scout, icon: <MapPin size={12} />, group: PRODUCTION_VIEW_GROUP.scout },
  { id: 'permit', label: PRODUCTION_VIEW_LABELS.permit, icon: <FileCheck size={12} />, group: PRODUCTION_VIEW_GROUP.permit },
  { id: 'cast', label: PRODUCTION_VIEW_LABELS.cast, icon: <Users size={12} />, group: PRODUCTION_VIEW_GROUP.cast },
  { id: 'crew', label: PRODUCTION_VIEW_LABELS.crew, icon: <Users size={12} />, group: PRODUCTION_VIEW_GROUP.crew },
  { id: 'rehearsal', label: PRODUCTION_VIEW_LABELS.rehearsal, icon: <CalendarDays size={12} />, group: PRODUCTION_VIEW_GROUP.rehearsal },
  { id: 'props', label: PRODUCTION_VIEW_LABELS.props, icon: <ClipboardList size={12} />, group: PRODUCTION_VIEW_GROUP.props },
  { id: 'costume', label: PRODUCTION_VIEW_LABELS.costume, icon: <Shirt size={12} />, group: PRODUCTION_VIEW_GROUP.costume },
  { id: 'makeup', label: PRODUCTION_VIEW_LABELS.makeup, icon: <Palette size={12} />, group: PRODUCTION_VIEW_GROUP.makeup },
  { id: 'extras', label: PRODUCTION_VIEW_LABELS.extras, icon: <UsersRound size={12} />, group: PRODUCTION_VIEW_GROUP.extras },
  { id: 'gear', label: PRODUCTION_VIEW_LABELS.gear, icon: <Wrench size={12} />, group: PRODUCTION_VIEW_GROUP.gear },
  { id: 'onset', label: PRODUCTION_VIEW_LABELS.onset, icon: <Clapperboard size={12} />, group: PRODUCTION_VIEW_GROUP.onset },
  { id: 'weather', label: PRODUCTION_VIEW_LABELS.weather, icon: <Cloud size={12} />, group: PRODUCTION_VIEW_GROUP.weather },
  { id: 'catering', label: PRODUCTION_VIEW_LABELS.catering, icon: <ChefHat size={12} />, group: PRODUCTION_VIEW_GROUP.catering },
  { id: 'transport', label: PRODUCTION_VIEW_LABELS.transport, icon: <Car size={12} />, group: PRODUCTION_VIEW_GROUP.transport },
  { id: 'safety', label: PRODUCTION_VIEW_LABELS.safety, icon: <Shield size={12} />, group: PRODUCTION_VIEW_GROUP.safety },
  { id: 'scriptsup', label: PRODUCTION_VIEW_LABELS.scriptsup, icon: <Star size={12} />, group: PRODUCTION_VIEW_GROUP.scriptsup },
  { id: 'camera', label: PRODUCTION_VIEW_LABELS.camera, icon: <Camera size={12} />, group: PRODUCTION_VIEW_GROUP.camera },
  { id: 'sound', label: PRODUCTION_VIEW_LABELS.sound, icon: <Mic size={12} />, group: PRODUCTION_VIEW_GROUP.sound },
  { id: 'mediaoffload', label: PRODUCTION_VIEW_LABELS.mediaoffload, icon: <HardDrive size={12} />, group: PRODUCTION_VIEW_GROUP.mediaoffload },
  { id: 'stills', label: PRODUCTION_VIEW_LABELS.stills, icon: <Images size={12} />, group: PRODUCTION_VIEW_GROUP.stills },
  { id: 'reports', label: PRODUCTION_VIEW_LABELS.reports, icon: <FileText size={12} />, group: PRODUCTION_VIEW_GROUP.reports },
  { id: 'wrap', label: PRODUCTION_VIEW_LABELS.wrap, icon: <ClipboardCheck size={12} />, group: PRODUCTION_VIEW_GROUP.wrap },
  { id: 'editorial', label: PRODUCTION_VIEW_LABELS.editorial, icon: <Send size={12} />, group: PRODUCTION_VIEW_GROUP.editorial },
  { id: 'spotting', label: PRODUCTION_VIEW_LABELS.spotting, icon: <AudioWaveform size={12} />, group: PRODUCTION_VIEW_GROUP.spotting },
  { id: 'cues', label: PRODUCTION_VIEW_LABELS.cues, icon: <Music2 size={12} />, group: PRODUCTION_VIEW_GROUP.cues },
  { id: 'vfx', label: PRODUCTION_VIEW_LABELS.vfx, icon: <Sparkles size={12} />, group: PRODUCTION_VIEW_GROUP.vfx },
  { id: 'colour', label: PRODUCTION_VIEW_LABELS.colour, icon: <Sparkles size={12} />, group: PRODUCTION_VIEW_GROUP.colour },
  { id: 'titles', label: PRODUCTION_VIEW_LABELS.titles, icon: <FileText size={12} />, group: PRODUCTION_VIEW_GROUP.titles },
  { id: 'money', label: PRODUCTION_VIEW_LABELS.money, icon: <DollarSign size={12} />, group: PRODUCTION_VIEW_GROUP.money },
  { id: 'po', label: PRODUCTION_VIEW_LABELS.po, icon: <Receipt size={12} />, group: PRODUCTION_VIEW_GROUP.po },
  { id: 'claims', label: PRODUCTION_VIEW_LABELS.claims, icon: <ShieldAlert size={12} />, group: PRODUCTION_VIEW_GROUP.claims },
  { id: 'risk', label: PRODUCTION_VIEW_LABELS.risk, icon: <AlertTriangle size={12} />, group: PRODUCTION_VIEW_GROUP.risk },
  { id: 'paperwork', label: PRODUCTION_VIEW_LABELS.paperwork, icon: <FileCheck2 size={12} />, group: PRODUCTION_VIEW_GROUP.paperwork },
  { id: 'comms', label: PRODUCTION_VIEW_LABELS.comms, icon: <MessageCircle size={12} />, group: PRODUCTION_VIEW_GROUP.comms },
];

/** The views that show the project's people, so they say when the crew could not be read. */
const CREW_VIEWS: ReadonlySet<View> = new Set<View>(['breakdown', 'money', 'paperwork', 'permit', 'cast', 'schedule', 'crew']);

const VIEW_IDS: string[] = VIEWS.map((v) => v.id);

/** The views whose layout has no header of its own: the Production tab gives them one (the rest open with their own ToolHeader). */
const TAB_HEADED: Partial<Record<View, string>> = {
  // Breakdown, Schedule and On set open with their own ToolHeader now (live
  // counts in the summary, design upgrade Wave 2); Readiness still takes the
  // tab's until its own lands with the IA restructure.
  readiness: 'What is ready for the next shoot day, and what unblocks the most.',
};

/** The groups, in the order of the job (lib/os/progress.ts says why). */
export const GROUPS: readonly ProductionGroup[] = PRODUCTION_GROUPS;

/** Story, schedule and people. The view is the Studio's (?view=), so milestones can link straight to it. */
export function ProductionTab({ view, onView, onNavigate, title = 'Production' }: { view: View; onView: (view: View) => void; onNavigate?: (place: Place) => boolean; /** The Studio section the tool is in (Prep, Shoot, Office, Write). */ title?: string }) {
  const { project, userId } = useStudio();
  const progressCtx = useProgressContext();
  const progress = progressCtx?.progress ?? null;
  // A person's own tools come first (their craft's working suite), without hiding anyone else's: the groups below stay whole.
  const me = useMyRole(project.id, userId);
  const myCaps = useMyCapabilities(project.id);
  const { byName: craftsByName } = useCrafts();
  const kit = me.craft || me.previewing ? toolkitFor(me.craft, me.craft ? craftsByName.get(me.craft)?.department : null) : null;
  // Only the tools the project's pack shows, under its own names for them (creative core B).
  const pack = usePackShape();
  const inPack = (v: View) => shapeShows(pack, viewToolKey(v));
  const nameOf = (v: View, fallback: string) => toolLabel(viewToolKey(v), fallback, pack);
  const myViews = (kit ? openableViews(kit, myCaps.caps) : []).filter(inPack);
  const [peeked, setPeeked] = useState<Set<View>>(new Set());
  const [ownLead, setOwnLead] = useState(false);
  const ownLeadValue = useMemo(() => ({ own: ownLead, setOwn: setOwnLead }), [ownLead]);
  const lockOf = (v: View) => {
    const id = PRODUCTION_VIEW_TOOL[v];
    const t = id ? toolState(progress, id) : null;
    return t && !t.unlocked && !peeked.has(v) ? t : null;
  };
  const lock = lockOf(view);
  // Wrap reports are written in the daily Production reports now (owner, 2026-12-05): an old link or the chip opens those.
  useEffect(() => { if (view === 'wrap') onView('reports'); }, [view, onView]);
  const [find, setFind] = useState('');
  const q = find.trim().toLowerCase();
  // A search keeps the open view's chip in sight, so the list never hides where you are.
  const shown = (v: (typeof VIEWS)[number]) => inPack(v.id) && (!q || nameOf(v.id, v.label).toLowerCase().includes(q) || v.id === view);
  // Groups can be folded; a search opens every group with a match, so a fold never hides a result.
  const [folded, setFolded] = useState<Set<string>>(new Set());
  // The full list stays shut until asked for (the open tool, "Your tools" and "Recently used" are always in reach); a search opens it.
  const [showAll, setShowAll] = useState(false);
  const listOpen = showAll || !!q;
  // Choosing a tool from the list closes it (and clears the search that opened it), so the tool is in view, not a scroll away.
  const pickFromList = (v: View) => { setShowAll(false); setFind(''); onView(v); };
  const toggleGroup =(g: string) => setFolded((prev) => { const n = new Set(prev); if (n.has(g)) n.delete(g); else n.add(g); return n; });
  // The last six tools opened, on this device only.
  const recent = useSyncExternalStore(subscribeRecent, () => recentSnapshot(VIEW_IDS), recentServerSnapshot);
  useEffect(() => { recordRecent(view, VIEW_IDS); }, [view]);
  // Tell the others in the project which tool this is, so each tool's header can say who else is in it.
  const { updateToolPresence } = usePresence();
  useEffect(() => {
    void updateToolPresence(`production:${view}`);
    return () => { void updateToolPresence(null); };
  }, [view, updateToolPresence]);
  const recentViews = recent.map((id) => VIEWS.find((v) => v.id === id)).filter((v): v is (typeof VIEWS)[number] => !!v && v.id !== view && shown(v));

  // The OS store's crew changes live (Realtime); re-read the joined rows then.
  const crewSignature = (project.crew ?? []).map((c) => `${c.id}:${c.role}`).join(',');
  const crewRead = useProjectCrew(project.id, crewSignature);
  const crew = crewRead.rows as unknown as CrewRow[];

  // One header names where you are and which tool, above Next up (owner, Dec 28): the section and group sit in its
  // eyebrow, the tool's own header below drops its repeated name and keeps its purpose, counts, search and actions.
  const openView = VIEWS.find((x) => x.id === view && inPack(x.id));
  const toolName = openView ? nameOf(openView.id, openView.label) : title;
  return (
    <section aria-labelledby="production-title">
      <div style={{ marginBottom: 12 }}>
        <ToolHeader as="h2" id="production-title"
          icon={openView ? React.cloneElement(openView.icon as React.ReactElement<{ size?: number }>, { size: 16 }) : undefined}
          eyebrow={openView ? `${title} · ${openView.group}` : title} title={toolName}
          purpose={!lock && TAB_HEADED[view] ? TAB_HEADED[view] : undefined} />
      </div>
      <StaleCopyBanner />
      <OwnLeadContext.Provider value={ownLeadValue}>
      <ProductionLead onView={onView} />
      <UnderTabHeaderContext.Provider value={true}>
      <ShownToolTitleContext.Provider value={toolName}>
      <ToolHereContext.Provider value={`production:${view}`}>
      <ToolFindProvider key={view}>
      {!lock && PRODUCTION_VIEW_TOOL[view] && <ToolIntro tool={toolState(progress, PRODUCTION_VIEW_TOOL[view]!)} />}
      {!lock && <ToolGuidance key={view} view={view} />}
      {lock && <LockedTool tool={lock} accent={project.accent_color} projectId={project.id} isOwner={project.creator_id === userId} onNavigate={onNavigate} onOpen={() => setPeeked((prev) => new Set(prev).add(view))} />}
      <ToolActionsContext.Provider value={!lock && recordKindOfView(view) ? <PrintRecordsButton kind={recordKindOfView(view)!} /> : null}>
      {!lock && crewRead.failed && CREW_VIEWS.has(view) && <div style={{ marginBottom: 12 }}><ErrorBar message="Could not read the project’s crew. Names and people below may be missing." onRetry={crewRead.reload} /></div>}
      {!lock && view === 'breakdown' && <BreakdownView crew={crew.map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? 'Crew' }))} onNavigate={(v) => onView(v as View)} />}
      {!lock && view === 'readiness' && <ReadinessView onNavigate={onNavigate ?? ((p) => { if (p.kind === 'studio' && p.tab === 'production' && p.view) { onView(p.view); return true; } return false; })} />}
      {!lock && view === 'locations' && <LocationsView />}
      {!lock && view === 'continuity' && <ContinuityView />}
      {!lock && view === 'money' && <MoneyView crew={crew.map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? 'Crew' }))} />}
      {!lock && view === 'paperwork' && <PaperworkView crewUnknown={!crewRead.known} crew={crew.map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? 'Crew', craft: c.craft ?? null }))} />}
      {!lock && view === 'onset' && <OnSetView onNavigate={onNavigate ?? ((p) => { if (p.kind === 'studio' && p.tab === 'production' && p.view) { onView(p.view); return true; } return false; })} />}
      {!lock && view === 'shots' && <ShotListView />}
      {!lock && view === 'weather' && <WeatherView />}
      {!lock && view === 'catering' && <CateringView />}
      {!lock && view === 'safety' && <SafetyView />}
      {!lock && view === 'props' && <PropsView />}
      {!lock && view === 'makeup' && <MakeupView />}
      {!lock && view === 'stills' && <StillsView />}
      {!lock && view === 'extras' && <ExtrasView />}
      {!lock && view === 'claims' && <ClaimsView />}
      {!lock && view === 'mediaoffload' && <MediaOffloadView />}
      {!lock && view === 'po' && <PoView />}
      {!lock && view === 'scriptsup' && <ScriptSupView />}
      {!lock && view === 'permit' && <PermitView crewUnknown={!crewRead.known} crew={crew.map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? 'Crew', craft: c.craft ?? null }))} />}
      {!lock && view === 'costume' && <CostumeView />}
      {!lock && view === 'sound' && <SoundReportView />}
      {!lock && view === 'camera' && <CameraReportView />}
      {!lock && view === 'risk' && <RiskRegisterView />}
      {!lock && view === 'director' && <DirectorNotebookView />}
      {!lock && view === 'revisions' && <RevisionsView />}
      {!lock && view === 'scout' && <ScoutView />}
      {!lock && view === 'rehearsal' && <RehearsalView />}
      {!lock && view === 'gear' && <GearView />}
      {!lock && view === 'dood' && <DoodView />}
      {!lock && view === 'comms' && <CommsView />}
      {!lock && view === 'cast' && <CastBreakdownView crew={crew} crewUnknown={!crewRead.known} />}
      {!lock && view === 'transport' && <TransportView />}
      {!lock && view === 'reports' && <ProductionReportView />}
      {!lock && view === 'schedule' && <ScheduleView crew={crew.map((c) => ({ ...c, username: c.profiles?.username ?? undefined }))} />}
      {!lock && view === 'crew' && <CrewView crew={crew} pending={crewRead.known ? undefined : crewRead.failed ? 'failed' : 'loading'} onChanged={crewRead.reload} />}
      </ToolActionsContext.Provider>
      </ToolFindProvider>
      </ToolHereContext.Provider>
      </ShownToolTitleContext.Provider>
      </UnderTabHeaderContext.Provider>
      </OwnLeadContext.Provider>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <input type="search" aria-label="Find a production tool" placeholder="Find a tool…" value={find} onChange={(e) => setFind(e.target.value)}
                  style={{ width: 'min(100%, 280px)', minHeight: 44, padding: '0 12px', borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.14)', background: 'transparent', color: 'var(--fg)', fontSize: 13 }} />
                <button type="button" aria-expanded={listOpen} aria-controls="production-tool-list" className={s.btn} style={{ minHeight: 44 }} onClick={() => setShowAll((v) => !v)}>
                  <ChevronRight size={12} aria-hidden style={{ transform: listOpen ? 'rotate(90deg)' : 'none', transition: 'transform 120ms' }} /> All tools ({VIEWS.filter((v) => inPack(v.id)).length})
                </button>
                <span style={{ fontSize: 12, color: 'var(--fg-dim)' }}>Open now: <strong style={{ color: 'var(--fg)' }}>{nameOf(view, PRODUCTION_VIEW_LABELS[view])}</strong></span>
              </div>
              {q && !VIEWS.some((v) => v.id !== view && shown(v)) && <p role="status" style={{ margin: 0, fontSize: 12, color: 'var(--fg-dim)' }}>No tool matches “{find}”.</p>}
              {kit && !q && (myViews.length > 0 || kit.home) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', minWidth: 90, flexShrink: 0 }}>Your tools{me.craft ? ` · ${me.craft}` : ''}</span>
                  <TabStrip label="Your tools" value={view} onChange={onView} style={{ flex: '1 1 auto' }} options={myViews.map((v) => ({ value: v, label: nameOf(v, PRODUCTION_VIEW_LABELS[v]) }))} />
                  {kit.home === 'call' && <span style={{ fontSize: 12, color: 'var(--fg-dim)' }}>Your working surface is your calls and pages, not the Studio: <Link href="/call" style={{ color: 'var(--fg)', textDecoration: 'underline' }}>open My calls</Link>.</span>}
                  {kit.home === 'review' && <span style={{ fontSize: 12, color: 'var(--fg-dim)' }}>You work through the review link, not the Studio.</span>}
                </div>
              )}
              {kit && !q && (
                <YourWorkflow craft={me.craft} department={me.craft ? craftsByName.get(me.craft)?.department : null} openable={myViews} onView={onView} projectId={project.id} signals={progressCtx?.signals ?? null} />
              )}
              {kit && me.previewing && !q && kit.gaps.length > 0 && (
                <div role="note" aria-label={`What ${me.craft ?? 'this role'} still lacks`} style={{ fontSize: 12, color: 'var(--fg-dim)', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--fg-muted)' }}>Still missing for this role:</strong> {kit.gaps.join(' · ')}
                </div>
              )}
              {recentViews.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', minWidth: 90, flexShrink: 0 }}>Recently used</span>
                  <TabStrip label="Recently used tools" value={view} onChange={onView} style={{ flex: '1 1 auto' }} options={recentViews.map((v) => ({ value: v.id, label: <>{v.icon} {nameOf(v.id, v.label)}</> }))} />
                </div>
              )}
              {listOpen && <div id="production-tool-list" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {GROUPS.filter((group) => VIEWS.some((v) => v.group === group && shown(v))).map((group) => {
                const open = !!q || !folded.has(group);
                return (
                <div key={group} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" aria-expanded={open} onClick={() => toggleGroup(group)} disabled={!!q}
                    style={{ all: 'unset', cursor: q ? 'default' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 44, fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', minWidth: 90, flexShrink: 0 }}>
                    <ChevronRight size={12} aria-hidden style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 120ms' }} />{group}
                    {!open && <span style={{ opacity: 0.7 }}> ({VIEWS.filter((v) => v.group === group && inPack(v.id)).length})</span>}
                  </button>
                  {open && <TabStrip label={`${group} views`} value={view} onChange={pickFromList} style={{ flex: '1 1 auto' }} options={VIEWS.filter((v) => v.group === group && shown(v)).map((v) => ({
                    value: v.id,
                    label: <>{v.icon} {nameOf(v.id, v.label)}{isPostView(v.id) && <span style={{ fontStyle: 'italic' }}> · in Post</span>}{isStoryView(v.id) && <span style={{ fontStyle: 'italic' }}> · in Write</span>}{v.id === 'wrap' && <span style={{ fontStyle: 'italic' }}> · in Production reports</span>}{lockOf(v.id) && <><Lock size={12} aria-hidden style={{ opacity: 0.7 }} /><span className="sr-only">(opens in {lockOf(v.id)!.phaseLabel})</span></>}</>,
                  }))} />}
                </div>
                );
              })}
              </div>}
            </div>
    </section>
  );
}
