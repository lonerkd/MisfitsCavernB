'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import type { useEditorScenes } from './useEditorScenes';
import { BoardView, OutlineView } from '@/components/editor/EditorCenterViews';
import { StoryFirstRun } from '@/components/story/StoryFirstRun';
import { WriteView } from '@/components/editor/WriteView';
import { WriteFooter } from '@/components/editor/WriteFooter';
import { PreviewView } from '@/components/editor/PreviewView';



export interface EditorCenterColumnProps {
  focusMode: boolean;
  activeView: "write" | "preview" | "board" | "outline";
  typing: boolean;
  activeProject: import("@/lib/os/types").Project | null;
  currentScript: import("@/lib/scriptos/storage").StoredScript | null;
  sessionUser: { id: string; } | null;
  content: string;
  storyChoice: import("@/lib/story/useStoryChoice").StoryChoice;
  setShowStoryInterview: React.Dispatch<React.SetStateAction<boolean>>;
  editorCtx: import("@/components/editor/editorCtx").EditorCtx;
  showSidebar: boolean;
  scenesList: import("@/lib/scriptos/types").ScriptLine[];
  lines: import("@/lib/scriptos/types").ScriptLine[];
  sceneIndex: ReturnType<typeof useEditorScenes>;
  sceneWordCounts: number[];
  sceneLabels: string[];
  timing: import("@/lib/scriptos/timing").ScriptTiming;
  dragSceneIdx: number | null;
  setDragSceneIdx: React.Dispatch<React.SetStateAction<number | null>>;
  dropSceneIdx: number | null;
  setDropSceneIdx: React.Dispatch<React.SetStateAction<number | null>>;
  jumpToScene: (sceneIndex: number, remember?: boolean, focus?: boolean) => void;
  reorderScenes: (from: number, to: number) => void;
  sceneFilter: "all" | "int" | "ext" | "day" | "night";
  setSceneFilter: React.Dispatch<React.SetStateAction<"all" | "int" | "ext" | "day" | "night">>;
  filteredScenes: import("@/lib/scriptos/types").ScriptLine[];
  applySkeleton: (scenes: import("@/lib/story/interview").SkeletonScene[]) => void;
}

export function EditorCenterColumn(p: EditorCenterColumnProps) {
  const { focusMode, activeView, typing, activeProject, currentScript, sessionUser, content, storyChoice, setShowStoryInterview, editorCtx, showSidebar, scenesList, lines, sceneIndex, sceneWordCounts, sceneLabels, timing, dragSceneIdx, setDragSceneIdx, dropSceneIdx, setDropSceneIdx, jumpToScene, reorderScenes, sceneFilter, setSceneFilter, filteredScenes, applySkeleton } = p;
  return (
    <>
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
