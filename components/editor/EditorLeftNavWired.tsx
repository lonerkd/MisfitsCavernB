'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import { sceneTypeColor } from '@/lib/scriptos/sceneVisuals';
import { EditorLeftNav } from '@/components/editor/EditorLeftNav';



export interface EditorLeftNavWiredProps {
  createAndOpenScript: (title: string, initialContent?: string | undefined) => Promise<void>;
  isMobile: boolean;
  closeSheet: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  setShowTitleEditor: React.Dispatch<React.SetStateAction<boolean>>;
  templateChoices: { key: string; label: string; description: string; content: string; }[];
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement, Element>) => void;
  scenesList: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").ScriptLine[];
  sceneWordCounts: number[];
  sceneLabels: string[];
  timing: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/timing").ScriptTiming;
  currentSceneIdx: number;
  sceneCharMap: string[][];
  actStructure: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/sceneviews").Acts;
  jumpToScene: (i: number) => void;
  reorderScenes: (from: number, to: number) => void;
  dragSceneIdx: number | null;
  setDragSceneIdx: React.Dispatch<React.SetStateAction<number | null>>;
  dropSceneIdx: number | null;
  setDropSceneIdx: React.Dispatch<React.SetStateAction<number | null>>;
}

export function EditorLeftNavWired(p: EditorLeftNavWiredProps) {
  const { createAndOpenScript, isMobile, closeSheet, fileInputRef, setShowTitleEditor, templateChoices, handleImportFile, scenesList, sceneWordCounts, sceneLabels, timing, currentSceneIdx, sceneCharMap, actStructure, jumpToScene, reorderScenes, dragSceneIdx, setDragSceneIdx, dropSceneIdx, setDropSceneIdx } = p;
  return (
    <>
    <EditorLeftNav
      onCreateScript={(title: string, initialContent?: string) => { void createAndOpenScript(title, initialContent); if (isMobile) closeSheet(); }}
      onImportScript={() => fileInputRef.current?.click()}
      onTitlePage={() => setShowTitleEditor(true)}
      templateChoices={templateChoices}
      fileInputRef={fileInputRef} handleImportFile={handleImportFile}
      scenesList={scenesList} sceneWordCounts={sceneWordCounts} sceneLabels={sceneLabels}
      sceneRuntimes={timing.scenes.map((x) => x.runtime)} sceneEighths={timing.scenes.map((x) => x.eighths)}
      currentSceneIdx={currentSceneIdx}
      sceneTypeColor={sceneTypeColor} sceneCharMap={sceneCharMap}
      actStructure={actStructure}
      jumpToScene={(i: number) => { jumpToScene(i); if (isMobile) closeSheet(); }} reorderScenes={reorderScenes}
      dragSceneIdx={dragSceneIdx} setDragSceneIdx={setDragSceneIdx}
      dropSceneIdx={dropSceneIdx} setDropSceneIdx={setDropSceneIdx}
    />
    </>
  );
}
