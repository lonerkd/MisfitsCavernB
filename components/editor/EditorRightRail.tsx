'use client';

// The right rail's panels, wired: the error boundary, the panel switcher and every panel's own props, moved out of the editor page unchanged.

import { EditorRevisionProposal } from './EditorRevisionProposal';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { placeNames } from '@/lib/film/rename-location';
import { EditorRightPanels } from '@/components/editor/EditorSidePanels';
import { SceneMusic } from '@/components/editor/SceneMusic';
import { isTableReadSupported } from '@/lib/scriptos/tableRead';
import { NotesPanel } from '@/components/notes/NotesPanel';
import { BreakdownPanel } from '@/components/editor/breakdown/BreakdownPanel';
import { EditorErrorBoundary } from '@/components/editor/EditorErrorBoundary';
import { DoubtfulReads } from '@/components/editor/DoubtfulReads';
import { LineOverrideButton } from '@/components/editor/LineOverrideButton';
import { WritingLoopPanel } from '@/components/editor/WritingLoop';
import { SceneNumberLock } from '@/components/editor/SceneNumberLock';
import type { StoredScript } from '@/lib/scriptos/storage';
import type { ProjectProgressState } from '@/lib/hooks/useProjectProgress';
import type { GutterItem } from '@/lib/film/gutter';
import type { Scene, ScriptLine } from '@/lib/scriptos/types';
import type { RightPanelTab } from './EditorSidePanels';
import type { ScriptTiming, CharacterTiming } from '@/lib/scriptos/timing';
import type { Revision } from '@/lib/scriptos/revisions';
import type { LintIssue } from '@/lib/scriptos/validator';
import type { CharacterStats } from '@/lib/scriptos/characters';
import type { Acts } from '@/lib/scriptos/sceneviews';
import type { ScriptKnowledge } from '@/lib/scriptos/knowledge';
import type { SuiteUse } from '@/lib/scriptos/suite-priors';
import type { BriefValue } from '@/lib/brief/core';
import type { Doubt } from '@/lib/scriptos/review';
import type { Project } from '@/lib/os/types';
import type { useEditorBreakdown } from './breakdown/useEditorBreakdown';
import type { useEditorScenes } from './useEditorScenes';
import type { useScriptStash } from '@/lib/scriptos/stash';
import type { useWritingLoop } from '@/lib/writing';
import type { useSprint } from './WritingLoop';
import type { useScriptCasting } from './useScriptCasting';
import type { useWritingRoomAudio } from './useWritingRoomAudio';
import type { useFilm } from './useFilm';

const SoundPanel = lazyPanel(() => import('@/components/editor/SoundPanel').then((m) => m.SoundPanel));
const SceneReferencesPanel = lazyPanel(() => import('@/components/editor/SceneReferencesPanel').then((m) => m.SceneReferencesPanel));
const ScriptAnalytics = lazyPanel(() => import('@/components/editor/ScriptAnalytics').then((m) => m.ScriptAnalytics));
const CharacterWarnings = lazyPanel(() => import('@/components/editor/CharacterWarnings').then((m) => m.CharacterWarnings));
const ScriptBranches = lazyPanel(() => import('@/components/editor/ScriptBranches').then((m) => m.ScriptBranches));
const EditorNextCard = lazyPanel(() => import('@/components/editor/EditorNextCard').then((m) => m.EditorNextCard));

export interface RailProps {
  scriptProject: Project | null;
  currentScript: StoredScript | null;
  content: string;
  renamePlace: (from: string, to: string) => Promise<string | null>;
  tools: { revisions: boolean; breakdown: boolean; };
  editorProgress: ProjectProgressState;
  gutter: GutterItem[];
  parsedScenes: Scene[];
  currentSceneIdx: number;
  rightPanel: RightPanelTab;
  setRightPanel: React.Dispatch<React.SetStateAction<RightPanelTab>>;
  activeView: "write" | "preview" | "board" | "outline";
  scenesList: ScriptLine[];
  getSceneType: (scene: ScriptLine) => { isInt: boolean; isExt: boolean; isDay: boolean; isNight: boolean; };
  sceneTypeColor: (scene: ScriptLine) => string;
  sceneWordCounts: number[];
  sceneLabels: string[];
  timing: ScriptTiming;
  sceneCharMap: string[][];
  insertElement: (type: string) => void;
  writing: ReturnType<typeof useWritingLoop>;
  sprint: ReturnType<typeof useSprint>;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  typewriterMode: boolean;
  setTypewriterMode: React.Dispatch<React.SetStateAction<boolean>>;
  nightModePreview: boolean;
  setNightModePreview: React.Dispatch<React.SetStateAction<boolean>>;
  initialPanel: RightPanelTab | null;
  handleLockRevision: () => Promise<void>;
  revisions: Revision[];
  setShowCompare: React.Dispatch<React.SetStateAction<boolean>>;
  applyWholeText: (text: string) => void;
  openScriptById: (id: string) => Promise<void>;
  setDiffRevisionId: React.Dispatch<React.SetStateAction<string | null>>;
  setShowDiff: React.Dispatch<React.SetStateAction<boolean>>;
  setContent: (text: string) => void;
  showSceneNumbers: boolean;
  setShowSceneNumbers: React.Dispatch<React.SetStateAction<boolean>>;
  showWatermark: boolean;
  setShowWatermark: React.Dispatch<React.SetStateAction<boolean>>;
  lintIssues: LintIssue[];
  jumpToLine: (lineIndex: number, remember?: boolean) => void;
  stash: ReturnType<typeof useScriptStash>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  wordCount: number;
  pageEst: number;
  uniqueLocations: [string, number][];
  chars: string[];
  charStats: CharacterStats[];
  dialogueRatio: number;
  actStructure: Acts;
  characterTiming: CharacterTiming[];
  knowledge: ScriptKnowledge;
  previousDraftUsed: { same: number; differs: number; };
  suiteUsed: SuiteUse;
  corrections: ReturnType<typeof useFilm>['corrections'];
  scriptFormat: string | undefined;
  jumpToScene: (sceneIndex: number, remember?: boolean, focus?: boolean) => void;
  renameCharacter: (from: string, to: string) => Promise<string | null>;
  startTableRead: (fromIndex?: number, opts?: { loop?: boolean; }) => void;
  targetRuntime: BriefValue | null;
  lines: ScriptLine[];
  rejectedNames: string[];
  isMobile: boolean;
  closeSheet: () => void;
  doubts: Doubt[];
  lineOverrides: ReturnType<typeof useFilm>['lineOverrides'];
  cursorLine: number;
  stopUndoCapturing: () => void | undefined;
  bd: ReturnType<typeof useEditorBreakdown>;
  projectCrew: ReturnType<typeof useScriptCasting>['projectCrew'];
  openElementId: string | null;
  setOpenElementId: React.Dispatch<React.SetStateAction<string | null>>;
  tableReadPlaying: boolean;
  tableReadLineIdx: number | null;
  tableSceneLoop: boolean;
  pauseTableRead: () => void;
  resumeTableRead: () => void;
  stopTableRead: () => void;
  activeProject: Project | null;
  sessionUser: { id: string; } | null;
  sceneIndex: ReturnType<typeof useEditorScenes>;
  projectAudioRefs: ReturnType<typeof useWritingRoomAudio>['refs'];
  setProjectAudioRefs: ReturnType<typeof useWritingRoomAudio>['setRefs'];
  playAudioRef: ReturnType<typeof useWritingRoomAudio>['play'];
  canTagMusic: boolean;
}

export function EditorRightRail(p: RailProps) {
  const { currentScript, content, renamePlace, tools, editorProgress, gutter, parsedScenes, currentSceneIdx, rightPanel, setRightPanel, activeView, scenesList, getSceneType, sceneTypeColor, sceneWordCounts, sceneLabels, timing, sceneCharMap, insertElement, writing, sprint, toast, typewriterMode, setTypewriterMode, nightModePreview, setNightModePreview, initialPanel, handleLockRevision, revisions, setShowCompare, applyWholeText, openScriptById, setDiffRevisionId, setShowDiff, setContent, showSceneNumbers, setShowSceneNumbers, showWatermark, setShowWatermark, lintIssues, jumpToLine, stash, textareaRef, wordCount, pageEst, uniqueLocations, chars, charStats, dialogueRatio, actStructure, characterTiming, knowledge, previousDraftUsed, suiteUsed, corrections, scriptFormat, jumpToScene, renameCharacter, startTableRead, targetRuntime, lines, rejectedNames, isMobile, closeSheet, doubts, lineOverrides, cursorLine, stopUndoCapturing, bd, projectCrew, openElementId, setOpenElementId, tableReadPlaying, tableReadLineIdx, tableSceneLoop, pauseTableRead, resumeTableRead, stopTableRead, activeProject, sessionUser, sceneIndex, projectAudioRefs, setProjectAudioRefs, playAudioRef, canTagMusic, scriptProject } = p;
  return (
    <EditorErrorBoundary onCrash={() => {
      try { localStorage.setItem(`mc_crash_backup_${currentScript?.id || 'draft'}`, content); } catch {}
    }}>
      <EditorRightPanels
        onRenamePlace={renamePlace}
        loadPlaceNames={() => (currentScript?.project_id ? placeNames(currentScript.project_id) : Promise.resolve([]))}
        showBreakdown={tools.breakdown}
        nextStep={scriptProject ? <EditorNextCard project={scriptProject} signals={editorProgress.signals} /> : null}
        currentStory={gutter.find((g) => g.line === parsedScenes[currentSceneIdx]?.startIndex) ?? null}
        rightPanel={rightPanel} setRightPanel={setRightPanel}
        activeView={activeView} currentSceneIdx={currentSceneIdx} scenesList={scenesList}
        getSceneType={getSceneType} sceneTypeColor={sceneTypeColor}
        sceneWordCounts={sceneWordCounts} sceneLabels={sceneLabels} sceneRuntimes={timing.scenes.map((s) => s.runtime)} sceneCharMap={sceneCharMap}
        insertElement={insertElement}
        writingPanel={<WritingLoopPanel loop={writing} sprint={sprint} toast={toast} />}
        typewriterMode={typewriterMode} setTypewriterMode={setTypewriterMode}
        nightModePreview={nightModePreview} setNightModePreview={setNightModePreview}
        analyticsInitiallyOpen={initialPanel === 'script'}
        handleLockRevision={handleLockRevision} revisions={revisions}
        onCompare={() => setShowCompare(true)}
        revisionProposal={<EditorRevisionProposal projectId={currentScript?.project_id ?? null} scriptId={currentScript?.id ?? null} format={scriptFormat ?? null} revisions={revisions} stored={sceneIndex.rows.flatMap((r) => (r ? [{ id: r.id, ordinal: r.ordinal ?? 0, scene_number: r.scene_number, heading: r.heading }] : []))} />}
        branchesPanel={<ScriptBranches script={currentScript} content={content} onApply={applyWholeText} onOpen={openScriptById} toast={toast} />}
        onViewRevision={(revisionId) => { setDiffRevisionId(revisionId); setShowDiff(true); }}
        setContent={applyWholeText} toast={toast}
        showSceneNumbers={showSceneNumbers} setShowSceneNumbers={setShowSceneNumbers}
        showWatermark={showWatermark} setShowWatermark={setShowWatermark}
        lintIssues={lintIssues} onJumpToLine={jumpToLine}
        stash={stash} textareaRef={textareaRef}
        currentScript={currentScript}
        analyticsPanel={<>
          <ScriptAnalytics
            currentScriptTitle={currentScript?.title} wordCount={wordCount} pageEst={pageEst}
            scenesList={scenesList} uniqueLocations={uniqueLocations} chars={chars} charStats={charStats}
            dialogueRatio={dialogueRatio} sceneWordCounts={sceneWordCounts} actStructure={actStructure}
            sceneCharMap={sceneCharMap} sceneLabels={sceneLabels} currentSceneIdx={currentSceneIdx} lintIssues={lintIssues}
            timing={timing} characterTiming={characterTiming} knowledge={knowledge} previousDraft={previousDraftUsed}
            suite={suiteUsed} projectId={currentScript?.project_id ?? null} onCorrected={corrections.upsertLocal}
            format={scriptFormat ?? null}
            onJumpToScene={jumpToScene} onRenameCharacter={renameCharacter}
            onReadFromScene={(i) => { const at = timing.scenes[i]?.start; if (at != null) { jumpToScene(i); startTableRead(at); } }}
            targetMinutes={typeof targetRuntime === 'number' ? targetRuntime : null}
            briefHref={currentScript?.project_id ? `/projects/${currentScript.project_id}#brief` : undefined}
          />
          <CharacterWarnings
            lines={lines} scenes={parsedScenes} rejectedNames={rejectedNames} storageKey={currentScript?.id ?? ''}
            onJump={(line) => { jumpToLine(line); if (isMobile) closeSheet(); }}
          />
        </>}
        readingPanel={
          <>
            <DoubtfulReads doubts={doubts} projectId={currentScript?.project_id ?? null} scriptId={currentScript?.id ?? null} onSaved={corrections.upsertLocal} onOverridden={() => { lineOverrides.reload(); }} />
            <LineOverrideButton
              projectId={currentScript?.project_id ?? null}
              scriptId={currentScript?.id ?? null}
              lineIndex={cursorLine}
              lineText={lines[cursorLine]?.text}
              currentType={lines[cursorLine]?.type ?? 'action'}
              onSaved={() => { lineOverrides.reload(); }}
            />
          </>
        }
        sceneNumberPanel={<SceneNumberLock content={content} lines={lines} toast={toast} apply={(text) => { stopUndoCapturing(); setContent(text); }} />}
        breakdownPanel={
          <BreakdownPanel
            bd={bd}
            projectId={currentScript?.project_id ?? null}
            sceneIdx={currentSceneIdx}
            sceneLabel={currentSceneIdx >= 0 ? sceneLabels[currentSceneIdx] : undefined}
            heading={currentSceneIdx >= 0 ? parsedScenes[currentSceneIdx]?.heading ?? null : null}
            speakingCast={currentSceneIdx >= 0 ? parsedScenes[currentSceneIdx]?.characters ?? [] : []}
            crew={projectCrew.filter((m) => m.status !== 'declined').map((m) => ({ user_id: m.user_id, username: m.username || 'Crew' }))}
            openElementId={openElementId}
            setOpenElementId={setOpenElementId}
            onJumpToScene={jumpToScene}
          />
        }
        soundPanel={
          <SoundPanel
            tableRead={{
              supported: isTableReadSupported(), playing: tableReadPlaying, lineIdx: tableReadLineIdx, totalLines: lines.length,
              sceneStartLine: currentSceneIdx >= 0 ? parsedScenes[currentSceneIdx]?.startIndex ?? null : null,
              start: startTableRead, looping: tableSceneLoop, pause: pauseTableRead, resume: resumeTableRead, stop: stopTableRead,
            }}
            sceneLabel={currentSceneIdx >= 0 && parsedScenes[currentSceneIdx] ? `Scene ${sceneLabels[currentSceneIdx]}` : null}
            sceneBody={currentSceneIdx >= 0 && parsedScenes[currentSceneIdx] ? lines.slice(parsedScenes[currentSceneIdx].startIndex + 1, parsedScenes[currentSceneIdx].endIndex + 1).map((l) => l.text).join('\n') : ''}
            timeOfDay={currentSceneIdx >= 0 ? parsedScenes[currentSceneIdx]?.timeOfDay ?? '' : ''}
            projectId={activeProject?.id ?? null} userId={sessionUser?.id ?? null}
            sceneId={currentSceneIdx >= 0 ? sceneIndex.rows[currentSceneIdx]?.id ?? null : null}
            refs={projectAudioRefs} onRefsChanged={setProjectAudioRefs} playRef={playAudioRef} canTag={canTagMusic} scriptId={currentScript?.id ?? null}
          />
        }
        sceneMusic={
          <SceneMusic
            sceneId={currentSceneIdx >= 0 ? sceneIndex.rows[currentSceneIdx]?.id ?? null : null}
            refs={projectAudioRefs} play={playAudioRef} openSound={() => setRightPanel('audio')}
          />
        }
        notesPanel={
          <NotesPanel
            scriptId={currentScript?.id ?? null}
            projectId={currentScript?.project_id ?? null}
            userId={sessionUser?.id ?? null}
            isProjectOwner={!!sessionUser?.id && activeProject?.id === currentScript?.project_id && activeProject?.creator_id === sessionUser.id}
            sceneId={currentSceneIdx >= 0 ? sceneIndex.rows[currentSceneIdx]?.id ?? null : null}
            context={currentSceneIdx >= 0 && parsedScenes[currentSceneIdx] ? `Scene ${sceneLabels[currentSceneIdx]} · ${parsedScenes[currentSceneIdx].heading}`.slice(0, 200) : null}
          />
        }
        referencesPanel={
          <SceneReferencesPanel
            projectId={currentScript?.project_id ?? null}
            userId={sessionUser?.id ?? null}
            sceneNumber={currentSceneIdx >= 0 ? currentSceneIdx + 1 : null}
            sceneLabel={currentSceneIdx >= 0 ? sceneLabels[currentSceneIdx] ?? null : null}
            heading={currentSceneIdx >= 0 ? parsedScenes[currentSceneIdx]?.heading ?? null : null}
            row={currentSceneIdx >= 0 ? sceneIndex.rows[currentSceneIdx] ?? null : null}
            note={currentSceneIdx >= 0 ? sceneIndex.notes[currentSceneIdx] ?? '' : ''}
            color={currentSceneIdx >= 0 ? sceneIndex.colors[currentSceneIdx] ?? null : null}
            onNote={(note) => sceneIndex.setNote(currentSceneIdx, note)}
            onTag={(color) => sceneIndex.tag(currentSceneIdx, color)}
            syncState={sceneIndex.sync.state}
          />
        }
      />
    </EditorErrorBoundary>
  );
}
