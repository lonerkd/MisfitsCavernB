'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import { Minimize } from 'lucide-react';
import { BoardView, OutlineView } from '@/components/editor/EditorCenterViews';
import { StoryFirstRun } from '@/components/story/StoryFirstRun';
import { WriteView } from '@/components/editor/WriteView';
import { WriteFooter } from '@/components/editor/WriteFooter';
import { PreviewView } from '@/components/editor/PreviewView';



export interface EditorCenterColumnProps {
  focusMode: boolean;
  setFocusMode: React.Dispatch<React.SetStateAction<boolean>>;
  activeView: "write" | "preview" | "board" | "outline";
  typing: boolean;
  activeProject: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/os/types").Project | null;
  currentScript: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/storage").StoredScript | null;
  sessionUser: { id: string; } | null;
  content: string;
  storyChoice: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/story/useStoryChoice").StoryChoice;
  setShowStoryInterview: React.Dispatch<React.SetStateAction<boolean>>;
  editorCtx: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/components/editor/editorCtx").EditorCtx;
  showSidebar: boolean;
  scenesList: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").ScriptLine[];
  lines: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").ScriptLine[];
  sceneIndex: { indexed: boolean; rows: ({ color: string | null; created_at: string | null; est_duration: string | null; heading: string | null; id: string; location: string | null; location_id: string | null; note: string | null; omitted: boolean; ordinal: number | null; project_id: string; read_at: string | null; read_seconds: number | null; removed_at: string | null; scene_label: string | null; scene_number: number; script_id: string | null; shoot_day: number | null; shoot_day_id: string | null; status: string; story_confirmed: boolean; story_day: number | null; story_time: string | null; time_of_day: string | null; title: string; updated_at: string; } | null)[]; notes: string[]; colors: (string | null)[]; reads: (number | null)[]; saveRead: (i: number, seconds: number) => void; setNote: (i: number, note: string) => Promise<boolean>; tag: (i: number, color: string) => Promise<boolean>; sync: { state: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/studio/index").SyncState; error: string | null; syncNow: () => Promise<void>; }; scenes: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/studio/live").LiveRows<{ color: string | null; created_at: string | null; est_duration: string | null; heading: string | null; id: string; location: string | null; location_id: string | null; note: string | null; omitted: boolean; ordinal: number | null; project_id: string; read_at: string | null; read_seconds: number | null; removed_at: string | null; scene_label: string | null; scene_number: number; script_id: string | null; shoot_day: number | null; shoot_day_id: string | null; status: string; story_confirmed: boolean; story_day: number | null; story_time: string | null; time_of_day: string | null; title: string; updated_at: string; }>; };
  sceneWordCounts: number[];
  sceneLabels: string[];
  timing: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/timing").ScriptTiming;
  dragSceneIdx: number | null;
  setDragSceneIdx: React.Dispatch<React.SetStateAction<number | null>>;
  dropSceneIdx: number | null;
  setDropSceneIdx: React.Dispatch<React.SetStateAction<number | null>>;
  jumpToScene: (sceneIndex: number, remember?: boolean, focus?: boolean) => void;
  reorderScenes: (from: number, to: number) => void;
  sceneFilter: "all" | "int" | "ext" | "day" | "night";
  setSceneFilter: React.Dispatch<React.SetStateAction<"all" | "int" | "ext" | "day" | "night">>;
  filteredScenes: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").ScriptLine[];
  applySkeleton: (scenes: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/story/interview").SkeletonScene[]) => void;
}

export function EditorCenterColumn(p: EditorCenterColumnProps) {
  const { focusMode, setFocusMode, activeView, typing, activeProject, currentScript, sessionUser, content, storyChoice, setShowStoryInterview, editorCtx, showSidebar, scenesList, lines, sceneIndex, sceneWordCounts, sceneLabels, timing, dragSceneIdx, setDragSceneIdx, dropSceneIdx, setDropSceneIdx, jumpToScene, reorderScenes, sceneFilter, setSceneFilter, filteredScenes, applySkeleton } = p;
  return (
    <>
          {focusMode && (
            <button aria-label="Minimize" onClick={() => setFocusMode(false)} style={{
              position: 'absolute', top: 20, right: 20, zIndex: 100,
              background: 'transparent', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer'
            }}>
              <Minimize size={20} />
            </button>
          )}

          {activeView === 'write' && !focusMode && !typing && !!activeProject && activeProject.id === currentScript?.project_id && (
            <StoryFirstRun
              projectId={activeProject.id} projectType={activeProject.project_type}
              isOwner={!!sessionUser?.id && activeProject.creator_id === sessionUser.id}
              scriptText={content} interviewLoaded={storyChoice.loaded} answered={storyChoice.answered}
              onStart={() => setShowStoryInterview(true)}
            />
          )}

                    {activeView === 'write' && <WriteView ctx={editorCtx} />}

                    {/* The beat timeline hugs the screen's left edge — only when the story map isn't open there already. */}
                    {activeView === 'write' && !focusMode && !showSidebar && !typing && <WriteFooter ctx={editorCtx} />}

                    {activeView === 'preview' && <PreviewView ctx={editorCtx} />}

          {activeView === 'board' && (
            <BoardView
              scenesList={scenesList} lines={lines} sceneColors={sceneIndex.colors} sceneNotes={sceneIndex.notes}
              sceneWordCounts={sceneWordCounts} sceneLabels={sceneLabels} sceneRuntimes={timing.scenes.map((s) => s.runtime)} dragSceneIdx={dragSceneIdx} setDragSceneIdx={setDragSceneIdx}
              dropSceneIdx={dropSceneIdx} setDropSceneIdx={setDropSceneIdx} jumpToScene={jumpToScene}
              setSceneNote={sceneIndex.setNote} reorderScenes={reorderScenes}
            />
          )}

          {activeView === 'outline' && (
            <OutlineView
              sceneFilter={sceneFilter} setSceneFilter={setSceneFilter} filteredScenes={filteredScenes}
              scenesList={scenesList} lines={lines} sceneColors={sceneIndex.colors} sceneNotes={sceneIndex.notes}
              jumpToScene={jumpToScene} tagScene={sceneIndex.tag}
              onStoryInterview={() => setShowStoryInterview(true)}
              story={storyChoice} onApplyStructure={applySkeleton}
            />
          )}

    </>
  );
}
