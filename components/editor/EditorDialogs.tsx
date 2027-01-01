'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import { lazyPanel } from '@/components/ui/lazyPanel';
import { AnimatePresence } from 'framer-motion';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { readCompareScripts } from '@/lib/scriptos/storage';
import { type GoToTarget } from '@/lib/scriptos/goto';
import { GoToSceneModal } from '@/components/editor/EditorModals';
import { EditorErrorBoundary } from '@/components/editor/EditorErrorBoundary';
import { CharacterBibleModal } from '@/components/editor/CharacterBibleModal';
import { TitlePageModal } from '@/components/editor/TitlePageModal';
import { AutocompleteMenu } from '@/components/editor/AutocompleteMenu';

const StoryInterview = lazyPanel(() => import('@/components/story/StoryInterview').then((m) => m.StoryInterview));
const DiffModal = lazyPanel(() => import('@/components/editor/DiffModal').then((m) => m.DiffModal), { dialog: true });
const CompareVersions = lazyPanel(() => import('@/components/editor/CompareVersions').then((m) => m.CompareVersions), { dialog: true });

export interface EditorDialogsProps {
  showDiff: boolean;
  setShowDiff: React.Dispatch<React.SetStateAction<boolean>>;
  setDiffRevisionId: React.Dispatch<React.SetStateAction<string | null>>;
  revisions: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/revisions").Revision[];
  diffRevisionId: string | null;
  content: string;
  currentScript: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/storage").StoredScript | null;
  sessionUser: { id: string; } | null;
  activeProject: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/os/types").Project | null;
  showCompare: boolean;
  setShowCompare: React.Dispatch<React.SetStateAction<boolean>>;
  applyWholeText: (text: string) => void;
  revisionsFor: string | null;
  showAutocomplete: boolean;
  autocompleteItems: string[];
  autocompleteIdx: number;
  cursorPos: { top: number; left: number; };
  acceptAutocomplete: (item: string) => void;
  setAutocompleteIdx: React.Dispatch<React.SetStateAction<number>>;
  showTitleEditor: boolean;
  setShowTitleEditor: React.Dispatch<React.SetStateAction<boolean>>;
  titlePage: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/titlepage").TitlePage;
  handleTitlePageChange: (field: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/titlepage").TitlePageField, value: string) => void;
  showCharBible: boolean;
  setShowCharBible: React.Dispatch<React.SetStateAction<boolean>>;
  chars: string[];
  charProfiles: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/bible").CharacterProfile[];
  setCharProfiles: React.Dispatch<React.SetStateAction<import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/bible").CharacterProfile[]>>;
  charStats: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/characters").CharacterStats[];
  castings: Record<string, import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/supabase/casting").Casting>;
  projectCrew: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/supabase/crew-management").CrewMember[];
  crewKnown: boolean;
  crewFailed: boolean;
  reloadCrew: () => void;
  nameToId: Map<string, string>;
  handleCastCharacter: (characterId: string, characterName: string, crewUserId: string) => Promise<void>;
  corrections: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/studio/live").LiveRows<{ created_at: string; created_by: string | null; id: string; kind: string; name: string; project_id: string; }>;
  refreshWriterMemory: () => void;
  lines: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").ScriptLine[];
  parsedScenes: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").Scene[];
  jumpToLine: (lineIndex: number, remember?: boolean) => void;
  bibleAt: string | null;
  showStoryInterview: boolean;
  setShowStoryInterview: React.Dispatch<React.SetStateAction<boolean>>;
  storyChoice: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/story/useStoryChoice").StoryChoice;
  applySkeleton: (scenes: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/story/interview").SkeletonScene[]) => void;
  scriptFormat: string | undefined;
  showGoToScene: boolean;
  scenesList: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/types").ScriptLine[];
  sceneLabels: string[];
  scriptPages: { page: number; line: number; scene: number; }[];
  sceneCharMap: string[][];
  currentSceneIdx: number;
  goToSceneNum: string;
  setGoToSceneNum: React.Dispatch<React.SetStateAction<string>>;
  setShowGoToScene: React.Dispatch<React.SetStateAction<boolean>>;
  jumpToScene: (sceneIndex: number, remember?: boolean, focus?: boolean) => void;
}

export function EditorDialogs(p: EditorDialogsProps) {
  const { showDiff, setShowDiff, setDiffRevisionId, revisions, diffRevisionId, content, currentScript, sessionUser, activeProject, showCompare, setShowCompare, applyWholeText, revisionsFor, showAutocomplete, autocompleteItems, autocompleteIdx, cursorPos, acceptAutocomplete, setAutocompleteIdx, showTitleEditor, setShowTitleEditor, titlePage, handleTitlePageChange, showCharBible, setShowCharBible, chars, charProfiles, setCharProfiles, charStats, castings, projectCrew, crewKnown, crewFailed, reloadCrew, nameToId, handleCastCharacter, corrections, refreshWriterMemory, lines, parsedScenes, jumpToLine, bibleAt, showStoryInterview, setShowStoryInterview, storyChoice, applySkeleton, scriptFormat, showGoToScene, scenesList, sceneLabels, scriptPages, sceneCharMap, currentSceneIdx, goToSceneNum, setGoToSceneNum, setShowGoToScene, jumpToScene } = p;
  return (
    <>
      {showDiff && <DiffModal
        isOpen={showDiff}
        onClose={() => { setShowDiff(false); setDiffRevisionId(null); }}
        originalText={revisions.find(r => r.id === diffRevisionId)?.snapshot ?? ''}
        modifiedText={content}
        label={revisions.find(r => r.id === diffRevisionId)?.label ?? 'Revision'}
        // Review mode (accept or reject each change, kept per script) needs these; without them its switch never showed.
        projectId={currentScript?.project_id ?? undefined} scriptId={currentScript?.id ?? undefined} userId={sessionUser?.id ?? undefined}
        projectTitle={activeProject?.title} accent={activeProject?.accent_color ?? null} logo={activeProject?.logo_url ?? null}
      />}

      {showCompare && (
        <CompareVersions
          isOpen={showCompare}
          onClose={() => setShowCompare(false)}
          revisions={revisions}
          draft={content}
          readOthers={() => readCompareScripts(currentScript?.project_id ?? undefined, currentScript?.id)}
          onTake={applyWholeText}
          loading={!!currentScript && revisionsFor !== currentScript.id}
          projectTitle={activeProject?.title ?? 'Project'}
          scriptTitle={currentScript?.title ?? 'Script'}
          accent={activeProject?.accent_color ?? null}
          logo={activeProject?.logo_url ?? null}
        />
      )}

      <AutocompleteMenu open={showAutocomplete} items={autocompleteItems} activeIdx={autocompleteIdx} pos={cursorPos} onPick={acceptAutocomplete} onHover={setAutocompleteIdx} />

      <TitlePageModal open={showTitleEditor} onClose={() => setShowTitleEditor(false)} titlePage={titlePage} onChange={handleTitlePageChange} />

      <CharacterBibleModal
        open={showCharBible} onClose={() => setShowCharBible(false)}
        chars={chars} charProfiles={charProfiles} setCharProfiles={setCharProfiles} charStats={charStats}
        castings={castings} projectCrew={projectCrew} crewKnown={crewKnown} crewFailed={crewFailed} onRetryCrew={reloadCrew} nameToId={nameToId} onCastCharacter={handleCastCharacter}
        currentScript={currentScript} corrections={corrections} onRefreshWriterMemory={refreshWriterMemory}
        lines={lines} scenes={parsedScenes} onJumpToLine={jumpToLine} initialSelected={bibleAt}
      />

      <EditorErrorBoundary onCrash={() => {
        try { localStorage.setItem(`mc_crash_backup_${currentScript?.id || 'draft'}`, content); } catch {}
      }}>
        <AnimatePresence>
          {showStoryInterview && (
            <div style={{ position: 'fixed', inset: 0, background: 'var(--scrim-flat)', zIndex: 'var(--z-modal)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(16px + var(--mc-safe-top)) calc(16px + var(--mc-safe-right)) calc(16px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(16px + var(--mc-safe-left))' }} onClick={() => setShowStoryInterview(false)}>
              <div onClick={(e) => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 20, padding: 32, width: 640, maxWidth: '100%', maxHeight: '90dvh', overflowY: 'auto' }}>
                <StoryInterview projectId={currentScript?.project_id ?? ''} choice={storyChoice} onApply={applySkeleton} scriptFormat={readingFormat(scriptFormat)} />
              </div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showGoToScene && (
            <GoToSceneModal
              sceneCount={scenesList.length}
              headings={scenesList.map((s) => s.text)}
              labels={sceneLabels}
              pages={scriptPages}
              perScene={sceneCharMap}
              currentScene={currentSceneIdx}
              value={goToSceneNum}
              onChange={setGoToSceneNum}
              onJump={(target: GoToTarget) => {
                // A scene or a page is a destination: go, and put the box away.
                if (target.kind === 'scene') {
                  setShowGoToScene(false);
                  setGoToSceneNum('');
                  jumpToScene(target.scene - 1);
                  return;
                }
                if (target.kind === 'page') {
                  const row = scriptPages.find((p) => p.page === target.page);
                  setShowGoToScene(false);
                  setGoToSceneNum('');
                  if (row) jumpToLine(row.line);
                  return;
                }
                // A character's scenes come one after another: stay open, so
                // Enter again (the caret now in that scene) takes the next one.
                jumpToScene(target.scene);
              }}
              onClose={() => setShowGoToScene(false)}
            />
          )}
        </AnimatePresence>
      </EditorErrorBoundary>
    </>
  );
}
