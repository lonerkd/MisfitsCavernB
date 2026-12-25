'use client';

import { Button } from '@/components/ui/Button';
import { useSearchParams } from 'next/navigation';
import { DUR, EASE_EXPO } from '@/lib/ui/motion';
import { exportChoicesFor, exportChoiceLabel } from '@/lib/scriptos/export';
import { matchChord } from '@/lib/os/chords';
import { flushSync } from 'react-dom';
import React, { useCallback, useDeferredValue, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Minimize } from 'lucide-react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { renameCharacterInText, renamePlaceInText, validCharacterName, validPlaceName } from '@/lib/scriptos/rename';
import { renameLocationRecord, placeNames } from '@/lib/film/rename-location';
import { renameCharacterRow } from '@/lib/film/rename-character';
import { renameCharacterInOtherScripts, renamePlaceInOtherScripts, type OtherScriptsRename } from '@/lib/film/rename-in-other-scripts';
import { blankBeforeHeading } from '@/lib/scriptos/headingBlank';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { saveScript, listScriptChoices, readCompareScripts, type StoredScript, type ScriptChoice } from '@/lib/scriptos/storage';
import { useScriptImport, useScriptExport } from '@/components/editor/useScriptFiles';
import { useScriptReading } from '@/components/editor/useScriptReading';
import { toggleDualCaret } from '@/lib/scriptos/dual';
import { scenePositions as positionsOfScenes, reorderScenes as moveScene, filterScenes, sceneWordCounts as countSceneWords, sceneCharacters as speakersByScene, sceneAtCaret, stepScene, actStructure as actsFromWords } from '@/lib/scriptos/sceneviews';
import { lineOffset, type GoToTarget } from '@/lib/scriptos/goto';
import { NO_HISTORY, remember as rememberJump, stepHistory, type HistoryState } from '@/lib/scriptos/history';
import { applySelectionAction } from '@/lib/scriptos/selection';
import { addToStash, useScriptStash } from '@/lib/scriptos/stash';
import { expandSnippet, expansionAt, triggerSuggestions } from '@/lib/scriptos/snippets';
import { insertSnippet, startElement, acceptCompletion, wrapInParens, enterInHeading, cycleLine, setLineType, suggestionsAt } from '@/lib/scriptos/typing';
import { caretCoords } from '@/components/editor/caretCoords';
import { canonicalizeFountain } from '@/lib/scriptos/fountain-export';
import { getRevisions, createRevision, fetchRevisionsDB, createRevisionDB, type Revision } from '@/lib/scriptos/revisions';
import { saveTitlePage, getDefaultTitlePage, type TitlePage, type TitlePageField } from '@/lib/scriptos/titlepage';
import type { CharacterProfile } from '@/lib/scriptos/bible';
import { useToast } from '@/components/ui/Toast';
import { useScriptSync } from '@/lib/scriptos/sync';
import { useProject } from '@/lib/os';
import { useSwitchProject } from '@/lib/os/project-switch';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { audioRefUrl, listAudioRefs } from '@/lib/supabase/audio';
import { useOSGate } from '@/lib/os';
import { postToSplit, useSplitMessages } from '@/lib/split/pane';
import { timeCharacters, timeScript, lineAtPage } from '@/lib/scriptos/timing';
import { useBriefAnswer, useCanShape } from '@/lib/brief';
import { useProjectProgress } from '@/lib/hooks/useProjectProgress';
import { useHydrated } from '@/lib/hooks/useSearchParam';
import { toolState, type ToolId } from '@/lib/os/progress';
import { usePillStage } from '@/lib/os/PillContext';
import { FindReplaceBar, GoToSceneModal } from '@/components/editor/EditorModals';
import { BoardView, OutlineView } from '@/components/editor/EditorCenterViews';
// Analytics (with the timing table) loads on first open: /editor is at its bundle budget.
const ScriptAnalytics = dynamic(() => import('@/components/editor/ScriptAnalytics').then((m) => m.ScriptAnalytics), { ssr: false });
const CharacterWarnings = dynamic(() => import('@/components/editor/CharacterWarnings').then((m) => m.CharacterWarnings), { ssr: false });
import { scriptKnowledge } from '@/lib/scriptos/knowledge';
import { getSceneType, sceneTypeColor } from '@/lib/scriptos/sceneVisuals';
import { EditorRightPanels, type RightPanelTab } from '@/components/editor/EditorSidePanels';
import { useScriptAnnotations } from '@/components/editor/useScriptAnnotations';
import { useScriptCasting } from '@/components/editor/useScriptCasting';
import { useFindReplace } from '@/components/editor/useFindReplace';
import { useTableRead } from '@/components/editor/useTableRead';
import { SoundPanel } from '@/components/editor/SoundPanel';
// The interview opens on a tap: its questions for every form load then, not with the editor.
const StoryInterview = dynamic(() => import('@/components/story/StoryInterview').then((m) => m.StoryInterview), { ssr: false });
import { StoryFirstRun } from '@/components/story/StoryFirstRun';
import { useStoryChoice } from '@/lib/story/useStoryChoice';
import { skeletonFountain, type SkeletonScene } from '@/lib/story/interview';
import { SceneMusic } from '@/components/editor/SceneMusic';
import { isTableReadSupported } from '@/lib/scriptos/tableRead';
import { SceneReferencesPanel } from '@/components/editor/SceneReferencesPanel';
import { NotesPanel } from '@/components/notes/NotesPanel';
import { ShareScriptButton } from '@/components/editor/ShareScriptButton';
import { barAside, keyboardSeen, usePhoneLayout, type BarAside } from '@/lib/os/usePhone';
import { isTypable } from '@/components/phone/PhoneKeyboard';
import { BottomSheet } from '@/components/phone/BottomSheet';
import { PhoneEditorBar, VIEW_LABELS } from '@/components/editor/PhoneEditorBar';
import { PhoneIdentitySheet } from '@/components/editor/PhoneIdentitySheet';
import type { StripElement } from '@/components/editor/PhoneToolStrip';
import { requestNoteFocus } from '@/lib/notes/focus';
import { useEditorScenes } from '@/components/editor/useEditorScenes';
import { useEditorBreakdown } from '@/components/editor/breakdown/useEditorBreakdown';
import { BreakdownPanel } from '@/components/editor/breakdown/BreakdownPanel';
import { EditorLeftNav } from '@/components/editor/EditorLeftNav';
import { PanelResizeHandle, useEditorRails } from '@/components/editor/panelResize';
import { EditorErrorBoundary } from '@/components/editor/EditorErrorBoundary';

// The revision diff (and its diff library) loads the first time it's opened.
const DiffModal = dynamic(() => import('@/components/editor/DiffModal').then((m) => m.DiffModal), { ssr: false });
const ScriptBranches = dynamic(() => import('@/components/editor/ScriptBranches').then((m) => m.ScriptBranches), { ssr: false });
// Phone only: kept out of the desktop bundle, fetched as soon as the page knows it is on a phone (below), so it is
// there before the first tap into the script.
const EditorNextCard = dynamic(() => import('@/components/editor/EditorNextCard').then((m) => m.EditorNextCard), { ssr: false });
const loadPhoneToolStrip = () => import('@/components/editor/PhoneToolStrip').then((m) => m.PhoneToolStrip);
const PhoneToolStrip = dynamic(loadPhoneToolStrip, { ssr: false });
const CompareVersions = dynamic(() => import('@/components/editor/CompareVersions').then((m) => m.CompareVersions), { ssr: false });
import { EditorHeader } from '@/components/editor/EditorHeader';
import { WriteView, lineScrollTop } from '@/components/editor/WriteView';
import { WriteFooter } from '@/components/editor/WriteFooter';
import { PhoneSyncLine } from '@/components/editor/SyncStatusChip';
import { PreviewView } from '@/components/editor/PreviewView';
import type { EditorCtx } from '@/components/editor/editorCtx';
import { useCanShareScript } from '@/components/editor/ShareScriptButton';
import { useLineCutNotes } from '@/components/editor/useLineCutNotes';
import { placeLineNotes } from '@/lib/studio/cutlines';
import { sceneGutter } from '@/lib/film/gutter';
import { costByScene } from '@/lib/breakdown';
import { contextFromProject } from '@/lib/scriptos/context';
import { suiteUse, withSuitePriors } from '@/lib/scriptos/suite-priors';
import { previousDraftUse } from '@/lib/scriptos/previous-draft';
import { latestRevision, withPreviousDraft } from '@/lib/scriptos/reading-context';
import { DoubtfulReads } from '@/components/editor/DoubtfulReads';
import { LineOverrideButton } from '@/components/editor/LineOverrideButton';
import { doubtfulReads } from '@/lib/scriptos/review';
import { cueCard } from '@/lib/film/cue';
import { cueName } from '@/lib/film/sides';
import { typedWords, useWritingLoop } from '@/lib/writing';
import { WritingLoopPanel, useSprint } from '@/components/editor/WritingLoop';
import { useActivity } from '@/lib/island/activities';
import { sprintActivity } from '@/lib/island/sprintActivity';
import { useCharacters, useReadingCorrections, useProjectLocations, useLineOverrides, useReadingMemory, useSuitePriors, useSceneStates, useShootDays, type LineCutNote } from '@/lib/studio';

import { useScriptOpening } from '@/components/editor/useScriptOpening';
import { useScriptSaving } from '@/components/editor/useScriptSaving';
import { CharacterBibleModal } from '@/components/editor/CharacterBibleModal';
import { TitlePageModal } from '@/components/editor/TitlePageModal';
import { EditorStatusBar } from '@/components/editor/EditorStatusBar';
import { AutocompleteMenu } from '@/components/editor/AutocompleteMenu';
import { useMultiCursor } from '@/components/editor/useMultiCursor';
import { acceptEach, cycleEach, expandEach, type Range } from '@/lib/scriptos/multicursor';
import { SceneNumberLock } from '@/components/editor/SceneNumberLock';
import EditorLoading from './loading';
import { ownNumber, withoutNumber } from '@/lib/scriptos/scene-numbers';

import {
  TEMPLATES, TRANSITIONS, 
  TAB_TYPE_CYCLE, 
  transformLineForType,
} from '@/components/editor/editorPageParts';

export default function EditorPage() {
  // The router's address, not window.location: during a client-side navigation (a jump from the Studio, a link) the
  // window's address is still the old page's, so a ?scene= link would be read as no link at all.
  const addressParams = useSearchParams();
  const { user: sessionUser } = useOSGate();
  const { activeProject, projects, loading: projectsLoading } = useProject();
  const switchProject = useSwitchProject();
  const { playUri } = useSpotify();

  const [projectAudioRefs, setProjectAudioRefs] = useState<any[]>([]);

  useEffect(() => {
    if (activeProject?.id) {
      // The writing-room soundtrack is a nicety: without it the editor works the same.
      listAudioRefs(activeProject.id).then(setProjectAudioRefs, () => setProjectAudioRefs([]));
    }
  }, [activeProject?.id]);

  const playAudioRef = useCallback((ref: any) => {
    if (ref.reference_type === 'spotify') playUri(ref.uri);
    else if (ref.reference_type === 'custom_upload') {
      const url = audioRefUrl(ref.uri);
      new Audio(url).play();
    }
  }, [playUri]);

  const { toast } = useToast();
  // Latest toast for the run-once init effect, without re-running it.
  const toastRef = useRef(toast);
  useLayoutEffect(() => { toastRef.current = toast; });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const caretAfterRemote = useRef<[number, number] | null>(null);
  // Where the caret goes once the text the editor itself reshaped (an opening parenthesis, a Tab, an inserted element) is on screen.
  const caretAfterEdit = useRef<number | null>(null);
  const [cursorLine, setCursorLine] = useState(0);
  // Tab is a formatting key in the script. Escape hands it back, once, so a keyboard can leave the page.
  const tabLeavesScript = useRef(false);
  const highlightRef = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState('');
  const [currentScript, setCurrentScript] = useState<StoredScript | null>(null);
  const { isSyncing, collaborators, broadcastCursor, undo, redo, stopUndoCapturing } = useScriptSync(
    currentScript?.id || '',
    content,
    (next, mapIndex) => {
      // Someone else's words land in the text: keep this writer's caret where it was.
      const ta = textareaRef.current;
      if (mapIndex && ta && document.activeElement === ta) {
        caretAfterRemote.current = [mapIndex(ta.selectionStart), mapIndex(ta.selectionEnd)];
      }
      // A caret the editor has yet to place moves with the words that came in before it.
      if (mapIndex && caretAfterEdit.current !== null) caretAfterEdit.current = mapIndex(caretAfterEdit.current);
      // A collaborator's edit is already in the shared text; put it on screen at
      // once, so a key pressed a moment later is measured against what the
      // writer sees and cannot wipe the edit out.
      if (mapIndex) flushSync(() => setContent(next));
      else setContent(next);
    },
  );
  // A multi-caret key never fires the box's own change event, so the suggestion list is offered from here (set below,
  // where the suggestion state lives).
  const multiSuggestRef = useRef<(text: string | null, caret: number) => void>(() => {});
  const offerAfterMultiEdit = useCallback((text: string | null, caret: number) => multiSuggestRef.current(text, caret), []);
  const multiTabRef = useRef<(text: string, ranges: Range[], reverse: boolean) => { text: string; ranges: Range[] } | null>(() => null);
  const tabWithMultiCaret = useCallback((text: string, ranges: Range[], reverse: boolean) => multiTabRef.current(text, ranges, reverse), []);
  const multi = useMultiCursor({ textareaRef, content, setContent, afterEdit: offerAfterMultiEdit, onTab: tabWithMultiCaret });
  useLayoutEffect(() => {
    const caret = caretAfterRemote.current;
    const ta = textareaRef.current;
    caretAfterRemote.current = null;
    if (caret && ta && document.activeElement === ta) ta.setSelectionRange(caret[0], caret[1]);
    // The reshaped text has just been put on screen (which moves the caret to the end): put the caret where the edit left it,
    // now, not on a timer, so a key pressed at once cannot land at the end of the script.
    const placed = caretAfterEdit.current;
    if (placed !== null && ta) {
      caretAfterEdit.current = null;
      ta.focus();
      ta.setSelectionRange(placed, placed);
      // Say where the caret now is: a selection set from code is not always reported back as a select event
      // (Chrome now fires selectionchange at the text field itself), and the phone strip lights the caret's line from this.
      setCursorLine(ta.value.substring(0, placed).split('\n').length - 1);
    }
  }, [content]);
  const stash = useScriptStash(currentScript?.id ?? null);
  // Everything the text implies — lines, scenes, character stats, lint — worked
  // out from it. Deferred, so typing stays quick on a long script.
  const parseSource = useDeferredValue(content);
  const scriptFormat = currentScript?.format;
  // The cast people have chosen is what the reader knows about this project (read before the parse).
  const canTagMusic = useCanShape(activeProject?.id, !!sessionUser?.id && activeProject?.creator_id === sessionUser.id);
  const _canShareScript = useCanShareScript(currentScript, activeProject?.id === currentScript?.project_id ? activeProject?.creator_id : null);
  const { castings, projectCrew, crewKnown, crewFailed, reloadCrew, castCharacter: handleCastCharacter } = useScriptCasting(activeProject?.id);
  const corrections = useReadingCorrections(currentScript?.project_id ?? null);
  const locations = useProjectLocations(activeProject?.id ?? null);
  const lineOverrides = useLineOverrides(currentScript?.id ?? null);
  const { writerMemory, refresh: refreshWriterMemory } = useReadingMemory(sessionUser?.id ?? null);
  // What the rest of the suite knows (the bible a person wrote, the breakdown's cast and things, the roles being cast): priors for
  // the reader, under a person's own verdicts (lib/scriptos/suite-priors.ts). The Studio's sync reads with the same.
  const suitePriors = useSuitePriors(currentScript?.project_id ?? null, currentScript?.id ?? null);
  useEffect(() => {
    if (suitePriors.failed) toast(`Could not load part of what the project knows (${suitePriors.failed}), so the script may be read without it`, 'error');
  }, [suitePriors.failed, toast]);
  // The previous draft: the script's latest locked revision. It is read once for this context and kept (reading-context.ts), so a
  // keystroke re-reads only the text being typed; a line the earlier draft read with confidence is likelier read that way again.
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const earlierText = useMemo(() => latestRevision(revisions)?.snapshot ?? null, [revisions]);
  const readContext = useMemo(() => withPreviousDraft(withSuitePriors(contextFromProject(
    Object.values(castings),
    corrections.rows,
    writerMemory,
    lineOverrides.rows.map((r: { line_index: number; forced_type: string; line_text?: string | null }) => ({ line_index: r.line_index, forced_type: r.forced_type, line_text: r.line_text })),
    locations.rows.map((l: { name: string }) => ({ name: l.name })),
    undefined, // previousDraftCues
  ), suitePriors.priors), earlierText, scriptFormat), [castings, corrections.rows, writerMemory, lineOverrides.rows, locations.rows, suitePriors.priors, earlierText, scriptFormat]);
  // A long script is read in a worker so typing never waits on it; a short one is read in place (useScriptReading.ts).
  const { lines, parsedScenes, charStats, lintIssues } = useScriptReading(parseSource, readingFormat(scriptFormat), readContext, currentScript?.id);
  const doubts = useMemo(() => doubtfulReads(lines), [lines]);
  // One list per change of the rows, so the warnings are not worked out again on every render.
  const rejectedNames = useMemo(() => corrections.rows.filter((r) => r.kind === 'not_character').map((r) => r.name), [corrections.rows]);
  const knowledge = useMemo(() => scriptKnowledge({ lines, scenes: parsedScenes }), [lines, parsedScenes]);
  const previousDraftUsed = useMemo(() => previousDraftUse(lines), [lines]);
  const suiteUsed = useMemo(() => suiteUse(lines, readContext.suite), [lines, readContext.suite]);
  // The scene a line belongs to: the last heading at or above it.
  const sceneAtLine = useCallback((line: number) => {
    let ordinal = -1;
    for (let i = 0; i <= line && i < lines.length; i++) if (lines[i].type === 'slug') ordinal++;
    const heading = ordinal >= 0 ? parsedScenes[ordinal]?.heading : undefined;
    return heading ? { ordinal, heading } : null;
  }, [lines, parsedScenes]);

  const { annotations, annotationDraft, setAnnotationDraft, submitAnnotation, removeAnnotation } = useScriptAnnotations(currentScript?.id, sceneAtLine);

  // The table read follows the parse; each scene it times is stored by the scene index (built below).
  const saveReadRef = useRef<(sceneIdx: number, seconds: number) => void>(() => {});
  const { playing: tableReadPlaying, lineIdx: tableReadLineIdx, start: startTableRead, pause: pauseTableRead, resume: resumeTableRead, stop: stopTableRead } =
    useTableRead({ lines, scriptId: currentScript?.id, saveReadRef, textareaRef });

  const [_scripts, setScripts] = useState<StoredScript[]>([]);
  // The screenplays to pick from (titles only: a long script is never read to fill a list).
  const [scriptChoices, setScriptChoices] = useState<ScriptChoice[]>([]);

  // Resizable rails (Dec 12): stored widths + open state per device, the pair
  // clamped so the script column keeps its floor (panelResize).
  const rails = useEditorRails();
  const showSidebar = rails.open.left;
  const showRightSidebar = rails.open.right;
  const setShowSidebar = useCallback((v: boolean) => rails.setOpen('left', v), [rails.setOpen]);
  const setShowRightSidebar = useCallback((v: boolean) => rails.setOpen('right', v), [rails.setOpen]);
  // The phone has its own layout (a slim bar, bottom sheets, an element strip over the keyboard), chosen by size and touch, not by a breakpoint alone.
  const phone = usePhoneLayout();
  const isMobile = phone.phone;
  // Writing on a phone is led by focus, as the island's step-aside is (barAside): the moment the script (or any field) takes
  // focus the writing strip is there, and the keyboard's measured height only confirms and releases. It used to wait for the
  // keyboard to cover 120 px of the layout viewport, which iOS hides whenever it pans the page to the caret: the strip
  // vanished until a drag panned it back (owner, Dec 12 2026).
  const [aside, setAside] = useState<BarAside>('off');
  const seenKeyboard = keyboardSeen(phone);
  useEffect(() => {
    if (!isMobile) return;
    const read = () => setAside((prev) => barAside(prev, seenKeyboard, isTypable(document.activeElement)));
    read();
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', read);
    return () => { document.removeEventListener('focusin', read); document.removeEventListener('focusout', read); };
  }, [isMobile, seenKeyboard]);
  const typing = isMobile && aside !== 'off';
  useEffect(() => { if (isMobile) void loadPhoneToolStrip(); }, [isMobile]);
  const [stripH, setStripH] = useState(0);
  const [sheet, setSheet] = useState<null | 'scripts' | 'views' | 'tools' | 'more'>(null);
  // Picking a scene or a view on a phone puts the sheet away.
  const closeSheet = () => setSheet(null);
  const [showFormatMenu, setShowFormatMenu] = useState(false);
  // Autosave, Save now, and the on-device-only sync state (components/editor/useScriptSaving).
  const { saving, syncPending, handleSave, flushSave } = useScriptSaving({ currentScript, content, setCurrentScript, toast, toastRef });
  // Preview first (owner, Dec 11 2026): the page is the primary surface, editing
  // serves it. A deep link that names a line/scene/note is an editing intent, so
  // it lands in Write where the caret can go.
  // The server has no address to read, so both renders start on Preview and the
  // address is read once, in the first render after hydration: reading it in the
  // state initializer rendered Write on the client against Preview from the
  // server, a hydration error (React error 418) on every /editor?view=write.
  const [activeView, setActiveView] = useState<'write' | 'preview' | 'board' | 'outline'>('preview');
  const hydrated = useHydrated();
  const [readAddress, setReadAddress] = useState(false);
  if (hydrated && !readAddress) {
    setReadAddress(true);
    const q = addressParams;
    const view = q.get('view');
    if (view === 'write' || view === 'preview' || view === 'board' || view === 'outline') setActiveView(view);
    else if (q.has('line') || q.has('scene') || q.has('note')) setActiveView('write');
  }
  const [focusMode, setFocusMode] = useState(false);
  const [sceneFilter, setSceneFilter] = useState<'all' | 'int' | 'ext' | 'day' | 'night'>('all');

  const [revisionMode, setRevisionMode] = useState(false);

  const [cursorPos, setCursorPos] = useState({ top: 0, left: 0 });
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [autocompleteItems, setAutocompleteItems] = useState<string[]>([]);
  const [autocompleteIdx, setAutocompleteIdx] = useState(0);

  const [completionRange, setCompletionRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });

  const { open: showFindReplace, setOpen: setShowFindReplace, findText, setFindText, replaceText, setReplaceText, matchCase, setMatchCase, findCount, replaceAll: handleFindReplace, replaceOne: handleFindReplaceOne } =
    useFindReplace(content, setContent, stopUndoCapturing);

  const [rightPanel, setRightPanel] = useState<RightPanelTab>('scene');
  const [revisionsFor, setRevisionsFor] = useState<string | null>(null);
  const [showWatermark, setShowWatermark] = useState(false);

  const [titlePage, setTitlePage] = useState<TitlePage>(getDefaultTitlePage());
  const [showTitleEditor, setShowTitleEditor] = useState(false);
  const [showSceneNumbers, setShowSceneNumbers] = useState(true);
  const [charProfiles, setCharProfiles] = useState<CharacterProfile[]>([]);
  const [showCharBible, setShowCharBible] = useState(false);
  const [bibleAt, setBibleAt] = useState<string | null>(null);

  const [sessionStartWords, setSessionStartWords] = useState(0);
  const [showStoryInterview, setShowStoryInterview] = useState(false);
  const storyChoice = useStoryChoice(currentScript?.project_id ?? null, activeProject && activeProject.id === currentScript?.project_id ? (activeProject.project_type ?? activeProject.type) : null);
  const [showGoToScene, setShowGoToScene] = useState(false);
  const [goToSceneNum, setGoToSceneNum] = useState('');
  const [showCompare, setShowCompare] = useState(false);
  const [navHistory, setNavHistory] = useState<HistoryState>(NO_HISTORY);
  const [typewriterMode, setTypewriterMode] = useState(false);
  const [nightModePreview, setNightModePreview] = useState(false);

  const [dragSceneIdx, setDragSceneIdx] = useState<number | null>(null);
  const [dropSceneIdx, setDropSceneIdx] = useState<number | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [diffRevisionId, setDiffRevisionId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Which script opens, and following the session's project to its script
  // (components/editor/useScriptOpening).
  const { openScriptById, openScript, openScriptFromSplit, settled: scriptSettled } = useScriptOpening({ currentScript, activeProject, setCurrentScript, setContent, setScripts, setTitlePage, setCharProfiles, setSessionStartWords, toast, toastRef, flushSave });
  const choicesProjectId = activeProject?.id;
  const openScriptId = currentScript?.id;
  const openScriptTitle = currentScript?.title;
  useEffect(() => {
    let cancelled = false;
    listScriptChoices(choicesProjectId).then((c) => { if (!cancelled) setScriptChoices(c); });
    return () => { cancelled = true; };
  }, [choicesProjectId, openScriptId, openScriptTitle]);
  // New screenplays (the nav's New Script and templates) belong to the open project, with the text they start from.
  const createScriptHere = useCallback((title: string, initialContent?: string) => saveScript({ title, content: initialContent ?? '', project_id: currentScript?.project_id ?? activeProject?.id }), [activeProject?.id, currentScript?.project_id]);
  const templateChoices = [
    { key: 'feature', label: 'Feature', description: 'FADE IN, opening scenes', content: TEMPLATES['feature'] },
    { key: 'short', label: 'Short', description: 'One room, one night, FADE OUT', content: TEMPLATES['short'] },
    { key: 'tv-cold-open', label: 'TV cold open', description: 'Cold open into main titles', content: TEMPLATES['tv-cold-open'] },
  ];
  // Create-and-open flushes the open script first (the ≤2s loss window).
  const createAndOpenScript = useCallback(async (title: string, initialContent?: string) => {
    const flushed = await flushSave();
    if (flushed === 'failed') { toast('Last edits could not be saved — script not created. Save first.', 'error'); return; }
    if (flushed === 'device') toast('Saved on this device — it will sync when the server is reachable.', 'info');
    const created = await createScriptHere(title, initialContent);
    if (created) {
      setScripts((prev) => [...prev, created]);
      openScript(created);
      toast(`Now editing ${activeProject?.title ?? 'your project'} › ${created.title}`, 'success');
    } else {
      toast('Could not create script — check your connection', 'error');
    }
  }, [flushSave, createScriptHere, openScript, toast, activeProject?.title]);

  useEffect(() => {
    if (!currentScript) return;
    let active = true;
    (async () => {
      // A failed fetch must not leave Compare on "Reading the versions…" forever: fall back to this device's copies and say so.
      const remote = await fetchRevisionsDB(currentScript.id).catch(() => { if (active) toast('Could not load the saved versions from the server; showing this device’s copies.', 'error'); return [] as Awaited<ReturnType<typeof fetchRevisionsDB>>; });
      if (!active) return;
      setRevisions(remote.length > 0 ? remote : await getRevisions(currentScript.id));
      if (active) setRevisionsFor(currentScript.id);
    })();
    return () => { active = false; };
  }, [currentScript, toast]);

  useEffect(() => {
    // Typewriter keeps the caret line near the top third, measured from the
    // highlight layer's real layout (wrapped lines and page padding counted),
    // and only while the writer holds the caret — a remote edit must not
    // smooth-scroll the page out from under them.
    if (!typewriterMode || activeView !== 'write' || !textareaRef.current) return;
    const textarea = textareaRef.current;
    if (document.activeElement !== textarea) return;
    const line = textarea.value.substring(0, textarea.selectionStart).split('\n').length - 1;
    const lh = parseFloat(window.getComputedStyle(textarea).lineHeight || '25.6') || 25.6;
    const top = lineScrollTop(highlightRef.current, line, lh, 0);
    if (top == null) return;
    textarea.scrollTo({ top: Math.max(0, top - textarea.clientHeight * 0.3), behavior: 'smooth' });
  }, [content, typewriterMode, activeView]);

  // The writing loop: words typed today, the streak, sprints (lib/writing).
  const writing = useWritingLoop(sessionUser?.id ?? null);
  const sprint = useSprint(writing, toast);
  useActivity(sprintActivity(sprint)); // a running sprint is held on the island, with pause and reset

  const handleExport = useScriptExport({ currentScript, content, titlePage, toast, onDone: () => setShowFormatMenu(false) });

  // A whole-text change (a branch merge, or taking one back) is its own undo step, never folded into the last typing.
  const applyWholeText = useCallback((text: string) => { stopUndoCapturing(); setContent(text); }, [stopUndoCapturing]);

  const handleNormalize = useCallback(() => {
    if (!content.trim()) { toast('Nothing to format yet.', 'info'); return; }
    const normalized = canonicalizeFountain(content);
    if (normalized === content) { toast('Already in canonical Fountain form.', 'info'); return; }
    // Committed history entry so Normalize is a single click away from undo.
    stopUndoCapturing();
    setContent(normalized);
    toast('Formatting normalized to canonical Fountain.', 'success');
  }, [content, toast, stopUndoCapturing]);

  const handleLockRevision = useCallback(async () => {
    if (!currentScript) return;
    const rev = await createRevisionDB(currentScript.id, content, revisions.length, undefined, currentScript.project_id);
    if (rev) {
      setRevisions(prev => [...prev, rev]);
      toast(`Locked as ${rev.label}`, 'success');
    } else {

      const { revision } = await createRevision(currentScript.id, content);
      setRevisions(prev => [...prev, revision]);
      toast(`Locked locally as ${revision.label}`, 'info');
    }
  }, [currentScript, content, revisions.length, toast]);

  const toggleDualDialogue = useCallback(() => {
    const editor = textareaRef.current;
    if (!editor) return;
    const toggled = toggleDualCaret(content, editor.selectionStart);
    if (!toggled) { toast('Put the cursor on a character name to toggle dual dialogue', 'info'); return; }
    setContent(toggled.next);
    toast(toggled.added ? 'Marked as dual dialogue (^)' : 'Dual dialogue removed', 'success');
  }, [content, toast]);





  const handleImportFile = useScriptImport({ setScripts, setCurrentScript, setContent, toast });

  const handleTitlePageChange = useCallback((field: TitlePageField, value: string) => {
    setTitlePage(prev => {
      const updated: TitlePage = { ...prev, [field]: value };
      // Clearing the author is a choice that sticks; typing one takes it back.
      if (field === 'author') updated.noAuthor = !value.trim();
      if (currentScript) saveTitlePage(currentScript.id, updated);
      return updated;
    });
  }, [currentScript]);

  // Where the caret goes after an edit: the textarea is controlled, so set it once React has rendered.
  const placeCaret = (editor: HTMLTextAreaElement, caret: number) => {
    // Applied as soon as the new text is on screen (see the layout effect on `content`). If the text turns out to be
    // unchanged there is no new text to wait for, so the timer places it instead.
    caretAfterEdit.current = caret;
    setTimeout(() => {
      if (caretAfterEdit.current === null) return;
      caretAfterEdit.current = null;
      editor.focus();
      editor.setSelectionRange(caret, caret);
      setCursorLine(editor.value.substring(0, caret).split('\n').length - 1);
    }, 0);
  };

  // What a rename says about the project's other scripts.
  const alsoIn = (others: OtherScriptsRename | null) => (others?.renamed ? `, and ${others.renamed} other ${others.renamed === 1 ? 'script' : 'scripts'}` : '');
  const reportUnchanged = (others: OtherScriptsRename | null, from: string) => {
    if (!others || others.failed?.length === 0) return;
    toast(`${others.failed ? others.failed.map((t) => `“${t}”`).join(', ') : 'The other scripts'} could not be changed. Rename ${from} there too, or the old name comes back.`, 'error');
  };

  // Rename a character: the graph row first (castings and calls follow by id), then every cue in the text as one edit through the shared
  // text, so a co-writer's typing merges with it and the next scene sync keeps the new name.
  const renameCharacter = async (from: string, to: string): Promise<string | null> => {
    const invalid = validCharacterName(to);
    if (invalid) return invalid;
    const next = to.trim().replace(/\s+/g, ' ').toUpperCase();
    if (next === from.trim().toUpperCase()) return null;
    if (charStats.some((c) => c.name.toUpperCase() === next)) return `${next} is already a character in this script. Merging two characters is not supported: choose another name.`;
    // Work out the text edit first: if it finds nothing to rename, the graph is left alone too.
    const out = renameCharacterInText(content, lines, from, next);
    if (out.changed === 0) return `No cue for ${from} was found to rename.`;
    if (currentScript?.project_id) {
      const problem = await renameCharacterRow(currentScript.project_id, from, next);
      if (problem) return problem;
    }
    setContent(out.text);
    // The project's other scripts hold the name in their words too; one left behind brings the old character back.
    const others = currentScript?.project_id ? await renameCharacterInOtherScripts(currentScript.project_id, currentScript.id, from, next) : null;
    const cues = `${out.changed} ${out.changed === 1 ? 'cue' : 'cues'}`;
    toast(`${from} is now ${next} (${cues}${alsoIn(others)})`, 'success');
    reportUnchanged(others, from);
    return null;
  };

  // The same for a place: the location record first (scenes, the stripboard and the call sheet follow), then every heading naming it.
  const renamePlace = async (from: string, to: string): Promise<string | null> => {
    const invalid = validPlaceName(to);
    if (invalid) return invalid;
    const next = to.trim().replace(/\s+/g, ' ').toUpperCase();
    if (next === from.trim().toUpperCase()) return null;
    const out = renamePlaceInText(content, lines, from, next);
    if (out.changed === 0) return `No scene heading for ${from} was found to rename.`;
    let chose: { existing: string; leftBehind: string | null } | null = null;
    if (currentScript?.project_id) {
      const res = await renameLocationRecord(currentScript.project_id, from, next);
      if ('problem' in res) return res.problem;
      if (res.change.action === 'choose') chose = res.change;
    }
    setContent(out.text);
    const others = currentScript?.project_id ? await renamePlaceInOtherScripts(currentScript.project_id, currentScript.id, from, next) : null;
    const n = `${out.changed} ${out.changed === 1 ? 'heading' : 'headings'}${alsoIn(others)}`;
    toast(chose
      ? `${from} is now ${chose.existing} (${n}).${chose.leftBehind ? ` The record “${chose.leftBehind}” is still in Locations: merge or delete it there.` : ''}`
      : `${from} is now ${next} (${n})`, 'success');
    reportUnchanged(others, from);
    return null;
  };

  const insertElement = (type: string) => {
    const editor = textareaRef.current;
    if (!editor) return;
    const edit = insertSnippet(content, editor.selectionStart, editor.selectionEnd, type);
    setContent(edit.next);
    placeCaret(editor, edit.caret);
  };

  // The phone strip's element words: make the caret's line that element; on an empty line, start one there.
  const setElement = (type: StripElement) => {
    const editor = textareaRef.current;
    if (!editor) return;
    const edit = setLineType(content, editor.selectionStart, type, transformLineForType);
    if (edit === 'empty') {
      const start = startElement(content, editor.selectionStart, editor.selectionEnd, type === 'slug' ? 'scene' : type);
      setContent(start.next);
      placeCaret(editor, start.caret);
      return;
    }
    setContent(edit.next);
    placeCaret(editor, edit.caret);
  };

  // A stash snippet's trigger (`;word`) ending at the caret: the snippet takes its place as one undo step. False when the
  // word before the caret names no snippet.
  const expandAt = (editor: HTMLTextAreaElement, text: string, caret: number) => {
    const edit = expandSnippet(text, caret, stash.rows, { title: currentScript?.title, scene: sceneHeading });
    if (!edit) return false;
    stopUndoCapturing();
    setContent(edit.next);
    placeCaret(editor, edit.caret);
    // Close the step again once the expansion has reached the shared text, so typing that follows is its own undo.
    setTimeout(stopUndoCapturing, 0);
    return true;
  };

  const acceptAutocomplete = (item: string) => {
    const editor = textareaRef.current;
    if (!editor) return;
    // Several carets: each takes the suggestion where it is on offer.
    if (multi.active) {
      let out = acceptEach(content, multi.ranges, item, suggestFor);
      // A trigger picked from the list expands at once at every caret, as it does for one.
      if (item.startsWith(';')) out = expandEach(out.text, out.ranges, expansionFor);
      multi.apply(out.text, out.ranges);
      setShowAutocomplete(false);
      return;
    }
    const edit = acceptCompletion(content, completionRange, item);
    // A trigger picked from the list expands at once, however much of its word was typed.
    if (item.startsWith(';') && expandAt(editor, edit.next, completionRange.start + item.length)) { setShowAutocomplete(false); return; }
    setContent(edit.next);
    setShowAutocomplete(false);
    placeCaret(editor, edit.caret);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // With several carets the keys are theirs, except the ones the open suggestion list uses.
    const listKey = showAutocomplete && autocompleteItems.length > 0 && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key);
    if ((multi.active || !showAutocomplete) && !listKey && multi.onKeyDown(e)) return;
    if (e.key === 'Tab' && tabLeavesScript.current) { tabLeavesScript.current = false; return; }
    tabLeavesScript.current = e.key === 'Escape' && !showAutocomplete;
    if (showAutocomplete && autocompleteItems.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setAutocompleteIdx(i => (i + 1) % autocompleteItems.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setAutocompleteIdx(i => (i - 1 + autocompleteItems.length) % autocompleteItems.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); acceptAutocomplete(autocompleteItems[autocompleteIdx]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setShowAutocomplete(false); return; }
    }

    const editor = textareaRef.current;
    if (e.key === '(' && editor) {
      e.preventDefault();
      const edit = wrapInParens(content, editor.selectionStart, editor.selectionEnd);
      setContent(edit.next);
      placeCaret(editor, edit.caret);
      return;
    }

    // Alt + S stashes the selected words beside the script — the side panel's
    // "+ Add Selected", from the keyboard.
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS' && editor) {
      e.preventDefault();
      const selected = content.slice(editor.selectionStart, editor.selectionEnd);
      if (!selected.trim()) { toast('Select the words to stash', 'info'); return; }
      if (!currentScript?.id) { toast('Save the script first, then stash from it.', 'error'); return; }
      addToStash(currentScript.id, selected)
        .then((row) => { stash.upsertLocal(row); toast('Added to the stash', 'success'); })
        .catch((err: Error) => toast(err.message || 'Could not stash that', 'error'));
      return;
    }

    // Quick actions on a selection: Alt + U / L change its case, Alt + D
    // duplicates the line (or every line the selection covers).
    if (e.altKey && !e.ctrlKey && !e.metaKey && editor && (e.code === 'KeyU' || e.code === 'KeyL' || e.code === 'KeyD')) {
      const action = e.code === 'KeyU' ? 'upper' : e.code === 'KeyL' ? 'lower' : 'duplicate-line';
      const edit = applySelectionAction(content, editor.selectionStart, editor.selectionEnd, action);
      if (edit) {
        e.preventDefault();
        stopUndoCapturing();
        setContent(edit.next);
        const { start, end } = edit;
        setTimeout(() => {
          const ta = textareaRef.current;
          if (!ta) return;
          ta.focus();
          ta.setSelectionRange(start, end);
        }, 0);
        return;
      }
      if (action !== 'duplicate-line') {
        e.preventDefault();
        toast('Select the text to change its case', 'info');
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && editor && editor.selectionStart === editor.selectionEnd) {
      const edit = enterInHeading(content, editor.selectionStart);
      if (edit) {
        e.preventDefault();
        setContent(edit.next);
        placeCaret(editor, edit.caret);
        return;
      }
    }

    // A stash snippet's trigger (`;word`) right before the caret: Tab puts the snippet there.
    if (e.key === 'Tab' && !e.shiftKey && editor && editor.selectionStart === editor.selectionEnd && expandAt(editor, content, editor.selectionStart)) {
      e.preventDefault();
      return;
    }

    if (e.key === 'Tab') { e.preventDefault(); cycleElement(e.shiftKey); }
  };

  // Tab on a desk keyboard; a button on the phone's tool strip (a phone keyboard has no Tab).
  const cycleElement = (reverse: boolean) => {
    const editor = textareaRef.current;
    if (!editor) return;
    const cursor = editor.selectionStart;
    // The phone's Tab button expands a `;word` trigger too, as the desk Tab does.
    if (!reverse && cursor === editor.selectionEnd && expandAt(editor, content, cursor)) return;
    const lineIdx = content.substring(0, content.lastIndexOf('\n', cursor - 1) + 1).split('\n').length - 1;
    const edit = cycleLine(content, cursor, lines[lineIdx]?.type, reverse, TAB_TYPE_CYCLE, transformLineForType);
    if (edit === 'empty') { insertElement('scene'); return; }
    setContent(edit.next);
    placeCaret(editor, edit.caret);
  };

  /** What the suggestion list offers with the caret here: a stash trigger, a place, a character or a transition. */
  const suggestFor = (val: string, caretAt: number) => triggerSuggestions(val, caretAt, stash.rows) ?? suggestionsAt(val, caretAt, {
    slugs: lines.filter(l => l.type === 'slug').map(l => l.text),
    characters: chars,
    transitions: TRANSITIONS,
  });
  useLayoutEffect(() => {
    multiSuggestRef.current = (text, caret) => {
      const found = text === null ? null : suggestFor(text, caret);
      if (!found) { setShowAutocomplete(false); return; }
      setAutocompleteItems(found.items);
      setAutocompleteIdx(0);
      setCompletionRange({ start: found.start, end: found.end });
      // The new text reaches the box a frame later; the menu sits under the caret of the box's own range.
      requestAnimationFrame(() => { const ta = textareaRef.current; if (ta) setCursorPos(caretCoords(ta, found.end)); });
      setShowAutocomplete(true);
    };
  });

  const handleEditorChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const gap = blankBeforeHeading(content, e.target.value, e.target.selectionStart);
    const val = gap ? gap.next : e.target.value;
    const caretAt = gap ? gap.caret : e.target.selectionStart;
    const typed = typedWords(content, val);
    if (typed) { writing.add(typed); sprint.onType(typed); }
    setContent(val);
    if (gap) placeCaret(e.target, gap.caret);
    setCursorLine(val.substring(0, caretAt).split('\n').length - 1);
    broadcastCursor(caretAt);

    const ta = e.target;
    const found = suggestFor(val, caretAt);
    if (found) {
      setAutocompleteItems(found.items);
      setAutocompleteIdx(0);
      setCompletionRange({ start: found.start, end: found.end });
      setCursorPos(caretCoords(ta, found.end));
      setShowAutocomplete(true);
    } else {
      setShowAutocomplete(false);
    }
  };

  // The copy editor hands over whole text, with no textarea behind it — so no
  // autocomplete and no caret to place.
  const handleCopyChange = (val: string) => {
    const typed = typedWords(content, val);
    if (typed) { writing.add(typed); sprint.onType(typed); }
    setContent(val); // the sync layer turns this into a tracked local edit (undo included)
    setShowAutocomplete(false);
  };

  // Scene index, notes and colours (public.scenes for project scripts; this
  // device for personal ones) — see components/editor/useEditorScenes.
  const sceneIndex = useEditorScenes(currentScript, parsedScenes, (msg) => toastRef.current(msg, 'error'));
  useLayoutEffect(() => { saveReadRef.current = sceneIndex.saveRead; });
  const timing = useMemo(() => timeScript(lines, sceneIndex.reads), [lines, sceneIndex.reads]);
  const targetRuntime = useBriefAnswer(currentScript?.project_id, 'target_runtime');
  const editorProgress = useProjectProgress(currentScript?.project_id ?? null);
  const characterTiming = useMemo(() => timeCharacters(lines), [lines]);

  // Breakdown mode: tag what the shoot needs right in the script.
  const sceneIds = useMemo(() => sceneIndex.rows.map((r) => r?.id ?? null), [sceneIndex.rows]);
  const sceneCharacters = useMemo(() => parsedScenes.map((sc) => sc.characters ?? []), [parsedScenes]);
  const bd = useEditorBreakdown({
    projectId: currentScript?.project_id ?? null,
    lines, sceneIds, characters: sceneCharacters,
    onError: (msg) => toastRef.current(msg, 'error'),
  });
  const [openElementId, setOpenElementId] = useState<string | null>(null);
  const openBreakdown = useCallback((elementId?: string | null) => {
    if (isMobile) setSheet('tools'); else setShowRightSidebar(true);
    setRightPanel('scene');
    if (elementId !== undefined) setOpenElementId(elementId);
  }, [isMobile, setSheet, setRightPanel, setShowRightSidebar, setOpenElementId]);

  // The headings, shown without a locked number's #12# (the number is drawn where numbers go); same ids as `lines`.
  const scenesList = useMemo(() => lines.filter(l => l.type === 'slug').map((l) => (ownNumber(l.text) === null ? l : { ...l, text: withoutNumber(l.text) })), [lines]);

  const currentSceneIdx = useMemo(() => sceneAtCaret(lines, scenesList, cursorLine), [lines, scenesList, cursorLine]);
  const sceneHeading = scenesList[currentSceneIdx]?.text;

  /** The stash snippet a `;trigger` before this caret expands to; its macros read the scene this caret is in. */
  const expansionFor = (text: string, caret: number) => {
    const lineIdx = text.slice(0, caret).split('\n').length - 1;
    return expansionAt(text, caret, stash.rows, { title: currentScript?.title, scene: scenesList[sceneAtCaret(lines, scenesList, lineIdx)]?.text });
  };
  useLayoutEffect(() => {
    // Tab with several carets: a trigger before any caret expands (those carets only); otherwise every caret's line takes the next element.
    multiTabRef.current = (text, ranges, reverse) => {
      const expanded = reverse ? null : expandEach(text, ranges, expansionFor);
      if (expanded && expanded.text !== text) return expanded;
      // An empty line starts a scene, as one caret's Tab does.
      const fresh = insertSnippet('', 0, 0, 'scene');
      return cycleEach(text, ranges, (i) => lines[i]?.type, reverse, TAB_TYPE_CYCLE, transformLineForType, { insert: fresh.next, at: fresh.caret });
    };
  });


  // Heading offsets are computed at jump/reorder time, not per keystroke:
  // uppercasing and searching the whole script on every character typed was
  // S4's named remainder.
  const scenePositionsNow = () => positionsOfScenes(scenesList, content);
  /** A jump from Preview stays in Preview: scroll the page to the line. */
  const scrollPreviewToLine = (lineIndex: number) => {
    setCursorLine(lineIndex);
    requestAnimationFrame(() => {
      document.querySelector(`[data-preview-line="${lineIndex}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  };

  /** Where the caret was before a jump, for Alt + ← / →. */
  const rememberPlace = () => setNavHistory((h) => rememberJump(h, cursorLine));

  /** Scroll Write so a line sits three lines below the top, by the highlight layer's real layout. */
  const scrollWriteToLine = (lineIndex: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const lh = parseFloat(window.getComputedStyle(ta).lineHeight || '25.6') || 25.6;
    ta.scrollTop = lineScrollTop(highlightRef.current, lineIndex, lh) ?? Math.max(0, (lineIndex - 3) * lh);
    if (highlightRef.current) highlightRef.current.scrollTop = ta.scrollTop;
  };

  const jumpToScene = (sceneIndex: number, remember = true, focus = true) => {
    if (remember) rememberPlace();
    if (activeView === 'preview') {
      const line = parsedScenes[sceneIndex]?.startIndex;
      if (line != null) scrollPreviewToLine(line);
      return;
    }
    setActiveView('write');
    setTimeout(() => {
      const textarea = textareaRef.current;
      const idx = scenePositionsNow()[sceneIndex];
      if (!textarea || idx == null || idx < 0) return;
      // A linked pane's scene selection moves the caret and scrolls, but
      // never steals the keyboard from the pane the person is working in.
      if (focus) textarea.focus();
      textarea.setSelectionRange(idx, idx);
      const lineIndex = content.substring(0, idx).split('\n').length - 1;
      setCursorLine(lineIndex);
      scrollWriteToLine(lineIndex);
    }, 60);
  };


  /** Put the caret on a line (a page jump lands on the page's first line). */
  const jumpToLine = (lineIndex: number, remember = true) => {
    if (remember) rememberPlace();
    if (activeView === 'preview') { scrollPreviewToLine(lineIndex); return; }
    setActiveView('write');
    setTimeout(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const idx = lineOffset(content, lineIndex);
      textarea.focus();
      textarea.setSelectionRange(idx, idx);
      setCursorLine(lineIndex);
      scrollWriteToLine(lineIndex);
    }, 60);
  };




  /** Each page's first line and the scene it opens in (1-based; 0 before the first heading). */

  const scriptPages = useMemo(() => {
    const rows: { page: number; line: number; scene: number }[] = [];
    const total = Math.max(1, Math.ceil(timing.pages));
    for (let p = 1; p <= total; p++) {
      const line = lineAtPage(lines, p);
      if (line == null) break;
      rows.push({ page: p, line, scene: sceneAtCaret(lines, scenesList, line) + 1 });
    }
    return rows;
  }, [lines, scenesList, timing.pages]);

  const applySkeleton = (scenes: SkeletonScene[]) => {
    const { text, added, skipped, fill, unit } = skeletonFountain(scenes, content, readingFormat(scriptFormat), storyChoice.form);
    if (added === 0) { toast('Every beat of this skeleton is already in the script.', 'info'); setShowStoryInterview(false); return; }
    setContent((prev) => (prev.trim() ? prev.replace(/\s+$/, '') + '\n\n' + text : text));
    toast(`Added ${added} ${unit}${added === 1 ? '' : 's'} to the script${skipped ? ` (${skipped} already there)` : ''}. ${fill}`, 'success');
    setShowStoryInterview(false);
  };

  const reorderScenes = (from: number, to: number) => {
    const next = moveScene(content, scenePositionsNow(), from, to);
    if (next === null) return;
    stopUndoCapturing(); // its own undo step
    setContent(next);
    toast(`Moved scene ${from + 1} to ${to + 1}. Ctrl/⌘ Z undoes it.`, 'info');
  };
  const filteredScenes = useMemo(() => filterScenes(scenesList, sceneFilter), [scenesList, sceneFilter]);
  const chars = [...new Set(lines.filter(l => l.type === 'character').map(l => l.text.trim()))];
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const pageEst = Math.max(1, Math.round(timing.pages));
  const dialogueLines = lines.filter(l => l.type === 'dialogue').length;
  const actionLines = lines.filter(l => l.type === 'action').length;
  const dialogueRatio = actionLines + dialogueLines > 0 ? Math.round((dialogueLines / (actionLines + dialogueLines)) * 100) : 0;

  const sceneWordCounts = useMemo(() => countSceneWords(lines, scenesList), [lines, scenesList]);

  const sessionWordsWritten = Math.max(0, wordCount - sessionStartWords);

  const sceneCharMap = useMemo(() => speakersByScene(lines, scenesList), [lines, scenesList]);

  // Ctrl/⌘ + ↓ / ↑ walks the script scene by scene from wherever the caret is,
  // stopping at the first and last (never wrapping); Alt + ← / → walks back and
  // forward through the places the editor jumped from. Effect events, so the
  // chord handler is bound once and still reads the current caret and stacks.
  const stepToScene = useEffectEvent((direction: -1 | 1) => {
    const next = stepScene(currentSceneIdx, scenesList.length, direction);
    if (next !== null) jumpToScene(next);
  });
  const walkHistory = useEffectEvent((direction: -1 | 1) => {
    const step = stepHistory(navHistory, cursorLine, direction);
    if (step.place == null) return;
    setNavHistory(step.state);
    jumpToLine(step.place, false);
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl/⌘ chords come from the suite's table (`lib/os/chords.ts`); the global ones (search, split, help) are handled by the shell.
      const chord = matchChord(e, 'editor')?.id;
      if (chord === 'editor.save') { e.preventDefault(); handleSave(); }
      else if (chord === 'editor.find') { e.preventDefault(); setShowFindReplace(prev => !prev); }
      else if (chord === 'editor.focus') { e.preventDefault(); setFocusMode(prev => !prev); }
      else if (chord === 'editor.goto') { e.preventDefault(); setShowGoToScene(prev => !prev); }
      else if (chord === 'editor.next-scene') { e.preventDefault(); stepToScene(1); }
      else if (chord === 'editor.prev-scene') { e.preventDefault(); stepToScene(-1); }
      else if (document.activeElement === textareaRef.current && (chord === 'undo' || chord === 'redo' || chord === 'redo-y')) {
        e.preventDefault();
        if (chord === 'undo') undo(); else redo();
      }
      if (e.key === 'Escape') {
        if (focusMode) setFocusMode(false);
        if (showFindReplace) setShowFindReplace(false);
        if (showFormatMenu) setShowFormatMenu(false);
        if (showGoToScene) setShowGoToScene(false);
      }
      // Alt + ← / → walk back and forward through the places the editor jumped
      // from; Ctrl/⌘ + ↓ / ↑ step scene by scene (see `stepToScene` below).
      // Our jump history leads; a list (the scene nav, the board) that has the
      // focus or the pointer keeps its own Alt + ↑/↓ reordering below.
      if (e.altKey && !e.ctrlKey && !e.metaKey && document.activeElement === textareaRef.current && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        walkHistory(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleSave, focusMode, showFindReplace, setShowFindReplace, showFormatMenu, showGoToScene, undo, redo]);









  // ── Split screen: the other pane follows the caret's scene; the Studio can
  // send the script to a scene (in a split, or by ?scene=<id> on the URL).
  useEffect(() => {
    const scriptId = currentScript?.id;
    if (!scriptId) return;
    const t = setTimeout(() => postToSplit({ type: 'scene', scriptId, sceneId: sceneIds[currentSceneIdx] ?? null }), 250);
    return () => clearTimeout(t);
  }, [currentScript?.id, currentSceneIdx, sceneIds]);
  const jumpRef = useRef(jumpToScene);
  const jumpLineRef = useRef(jumpToLine);
  useLayoutEffect(() => { jumpRef.current = jumpToScene; jumpLineRef.current = jumpToLine; });

  // A cut note to open once its line is placed (?note=, or from the Studio pane).
  const [pendingNote, setPendingNote] = useState<string | null>(() => addressParams.get('note'));
  useSplitMessages((msg) => {
    // The Studio pane picked another script: open it here too.
    if (msg.type === 'open-script') {
      if (msg.scriptId !== currentScript?.id) void openScriptFromSplit(msg.scriptId);
      return;
    }
    if (msg.type !== 'open-scene' || msg.scriptId !== currentScript?.id) return;
    const idx = sceneIds.indexOf(msg.sceneId);
    // A selection (focus: false) whose scene the caret is already in moves
    // nothing; an explicit "Open in script" still jumps and focuses.
    if (idx >= 0 && !(msg.focus === false && idx === currentSceneIdx)) {
      jumpRef.current(idx, true, msg.focus !== false);
    }
    if (msg.noteId) setPendingNote(msg.noteId);
  });
  // `?panel=script` (a milestone's "Build a character" points at the character numbers, now in Analytics' Who speaks) opens that section of the rail, Analytics open,
  // once the script is up, in the sheet on a phone and in the side rail on a desk.
  const [initialPanel] = useState<RightPanelTab | null>(() => {
    const want = addressParams.get('panel');
    return want === 'scene' || want === 'audio' || want === 'script' || want === 'notes' ? want : null;
  });
  const panelParam = useRef<RightPanelTab | null>(initialPanel);
  useEffect(() => {
    const want = panelParam.current;
    if (!want || !currentScript?.id) return;
    panelParam.current = null;
    setRightPanel(want);
    if (isMobile) setSheet('tools'); else setShowRightSidebar(true);
  }, [currentScript?.id, isMobile]);
  const sceneParam = useRef<string | null>(addressParams.get('scene'));
  // `&read=1` (Sound's "Read from here"): read aloud from that scene. A reload has had no click, so the browser would not speak.
  const readParam = useRef(addressParams.get('read') === '1');
  const readRef = useRef(startTableRead);
  useLayoutEffect(() => { readRef.current = startTableRead; });
  useEffect(() => {
    const want = sceneParam.current;
    if (!want || !currentScript?.id) return;
    const idx = sceneIds.indexOf(want);
    if (idx < 0) return;
    sceneParam.current = null;
    jumpRef.current(idx);
    const from = parsedScenes[idx]?.startIndex;
    if (readParam.current && from != null && navigator.userActivation?.hasBeenActive !== false) readRef.current(from);
    readParam.current = false;
  }, [currentScript?.id, sceneIds, parsedScenes]);

  // `?line=N` (a character warning in the Studio): put the caret on that line once the script is read.
  const lineParam = useRef<number | null>(/^\d+$/.test(addressParams.get('line') ?? '') ? Number(addressParams.get('line')) : null);
  useEffect(() => {
    const want = lineParam.current;
    if (want === null || !currentScript?.id || lines.length === 0) return;
    lineParam.current = null;
    jumpLineRef.current(Math.min(want, lines.length - 1), false);
  }, [currentScript?.id, lines.length]);

  // Cut notes (Studio › Post) pinned to lines, shown in the margin.
  const lineCutNotes = useLineCutNotes(currentScript?.project_id ?? null);
  const cutNotesByLine = useMemo(
    () => placeLineNotes(lineCutNotes.notes, parsedScenes.map((sc, i) => ({ id: sceneIndex.rows[i]?.id ?? null, start: sc.startIndex })), lines.map((l) => l.text)),
    [lineCutNotes.notes, parsedScenes, sceneIndex.rows, lines],
  );
  // When in the story each scene is, and its shoot day: the left margin.
  const shootDays = useShootDays(currentScript?.project_id ?? null);
  const datedDays = useMemo(() => new Set(shootDays.rows.filter((d) => d.shoot_date).map((d) => d.day_number)), [shootDays.rows]);
  // The character whose cue the caret is on: who plays them, their look in this scene.
  const projectCharacters = useCharacters(currentScript?.project_id ?? null);
  const nameToId = useMemo(() => {
    const map = new Map<string, string>();
    for (const char of projectCharacters.rows) {
      map.set(char.name.toUpperCase(), char.id);
    }
    return map;
  }, [projectCharacters.rows]);
  const sceneStates = useSceneStates(currentScript?.project_id ?? null);
  const cue = useMemo(() => {
    const l = lines[cursorLine];
    if (!l || l.type !== 'character') return { card: null, line: cursorLine };
    const name = cueName(l.text);
    return {
      line: cursorLine,
      card: cueCard({
        cue: l.text, sceneId: sceneIndex.rows[currentSceneIdx]?.id ?? null, actor: castings[name]?.username,
        stats: charStats.find((cs) => cs.name.toUpperCase() === name), characters: projectCharacters.rows, states: sceneStates.rows,
      }),
    };
  }, [lines, cursorLine, sceneIndex.rows, currentSceneIdx, castings, charStats, projectCharacters.rows, sceneStates.rows]);
  const cueVerbs = {
    onOpenBible: (name: string) => { setBibleAt(name); setShowCharBible(true); },
    onFirstLine: (name: string) => {
      const cueIdx = lines.findIndex((l) => l.type === 'character' && cueName(l.text) === name);
      if (cueIdx < 0) return;
      const spoken = lines.findIndex((l, i) => i > cueIdx && l.type === 'dialogue');
      jumpToLine(spoken >= 0 ? spoken : cueIdx);
    },
  };
  // What each scene's tagged elements cost, in the margin beside its story time (the breakdown's prices, read only).
  const sceneCosts = useMemo(() => {
    const ids = sceneIds.filter((x): x is string => !!x);
    const byScene = costByScene(ids, bd.state.tags.rows, bd.state.elements.rows, bd.state.categories.rows);
    return sceneIds.map((id) => (id ? byScene.get(id)?.amount ?? null : null));
  }, [sceneIds, bd.state.tags.rows, bd.state.elements.rows, bd.state.categories.rows]);
  const gutter = useMemo(() => sceneGutter(parsedScenes, sceneIndex.rows, datedDays, sceneCosts), [parsedScenes, sceneIndex.rows, datedDays, sceneCosts]);
  const [cutNoteLine, setCutNoteLine] = useState<number | null>(null);
  const { setResolved: setCutNoteResolved } = lineCutNotes;
  const cutNoteUserId = sessionUser?.id;
  const resolveCutNote = useCallback(async (note: LineCutNote, resolved: boolean) => {
    if (!cutNoteUserId) return;
    try { await setCutNoteResolved(note, cutNoteUserId, resolved); }
    catch (e) { toastRef.current(e instanceof Error ? e.message : 'Could not update the note', 'error'); }
  }, [cutNoteUserId, setCutNoteResolved]);
  // "In script" on a cut note (?note=, or from the Studio pane): go to its line and open it.
  const pendingNoteLine = useMemo(() => {
    if (!pendingNote) return null;
    const hit = [...cutNotesByLine.entries()].find(([, placed]) => placed.some((p) => p.note.id === pendingNote));
    return hit ? hit[0] : null;
  }, [pendingNote, cutNotesByLine]);
  const [jumpLine, setJumpLine] = useState<number | null>(null);
  if (pendingNoteLine != null) {
    setPendingNote(null);
    setActiveView('write');
    setJumpLine(pendingNoteLine);
  }
  const jumpToNoteLine = useEffectEvent((line: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const at = content.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0);
    ta.focus();
    ta.setSelectionRange(at, at);
    setCursorLine(line);
    scrollWriteToLine(line);
    setCutNoteLine(line);
  });
  useEffect(() => {
    if (jumpLine == null) return;
    // Once the write view is on screen.
    const t = window.setTimeout(() => { setJumpLine(null); jumpToNoteLine(jumpLine); }, 120);
    return () => window.clearTimeout(t);
  }, [jumpLine]);

  // ── Publish the editor's live state to the Pill ────────────────────────────

  const openNotes = () => { setFocusMode(false); setRightPanel('notes'); if (isMobile) setSheet('tools'); else setShowRightSidebar(true); requestNoteFocus(); };
  usePillStage(
    {
      module: 'editor',
      title: currentScript?.title || 'Untitled',
      fields: [
        { label: 'Scene', value: scenesList.length ? `${Math.max(0, currentSceneIdx) + 1} / ${scenesList.length}` : '—', color: 'var(--accent)' },
        { label: 'Words', value: wordCount.toLocaleString(), color: 'var(--violet)' },
        { label: 'Pages', value: `${pageEst}` },
        { label: 'Save', value: saving ? 'Saving…' : syncPending ? 'On device — will sync' : 'Saved', color: saving || syncPending ? 'var(--warn)' : 'var(--ok)' },
      ],
      // No island controls (owner, 2026-12-11: the island switches, workflows
      // control): Focus lives in the header (and the phone More sheet), Find &
      // replace in the header / phone strip / its chord, notes in the header
      // and the rail's Notes tab, the sprint in the Writing loop panel.
    }
  );

  const actStructure = useMemo(() => actsFromWords(sceneWordCounts), [sceneWordCounts]);

  const uniqueLocations = useMemo(() => {
    const locs = new Map<string, number>();
    scenesList.forEach(s => {
      const match = s.text.toUpperCase().match(/(?:INT\.|EXT\.|INT\/EXT\.)\s*(.+?)(?:\s*-\s*|$)/);
      const loc = match ? match[1].trim() : s.text.trim();
      locs.set(loc, (locs.get(loc) || 0) + 1);
    });
    return Array.from(locs.entries()).sort((a, b) => b[1] - a[1]);
  }, [scenesList]);

  const cutNotes: EditorCtx['cutNotes'] = { byLine: cutNotesByLine, openLine: cutNoteLine, setOpenLine: setCutNoteLine, resolve: resolveCutNote, canResolve: !!sessionUser?.id };
  // Tools that arrive with the project's phase (a personal script has them all).
  const scriptProjectId = currentScript?.project_id ?? null;
  const toolOpen = (id: ToolId) => !scriptProjectId || !!(editorProgress.progress && toolState(editorProgress.progress, id)?.unlocked);
  const tools = { revisions: toolOpen('revisions'), breakdown: toolOpen('breakdown') };
  const editorCtx: EditorCtx = { multi, tools, cutNotes, gutter, cue: { ...cue, ...cueVerbs }, bd, openBreakdown, openFind: () => setShowFindReplace(true), openNotes, activeProject, activeView, annotationDraft, annotations, broadcastCursor, content, currentSceneIdx, currentScript, cursorLine, focusMode, handleEditorChange, handleCopyChange, handleEditorKeyDown, handleExport, handleLockRevision, handleNormalize, handleSave, highlightRef, lines, nightModePreview, pauseTableRead, removeAnnotation, resumeTableRead, revisionMode, saving, sceneWordCounts, scenesList, sessionWordsWritten, setActiveView, setAnnotationDraft, setCurrentScript, setCursorLine, setFocusMode, setRevisionMode, setShowCharBible, setShowFormatMenu, setShowRightSidebar, setShowSidebar, showFormatMenu, showRightSidebar, showSceneNumbers, showSidebar, showWatermark, startTableRead, stopTableRead, submitAnnotation, tableReadLineIdx, tableReadPlaying, textareaRef, titlePage, toggleDualDialogue, typewriterMode,
    projects, projectsLoading, scriptChoices, notesCount: annotations.length, syncPending,
    onOpenScript: (id: string) => { void openScriptById(id); },
    onSwitchProject: (project: Parameters<typeof switchProject>[0]) => { void flushSave().then((r) => { if (r !== 'failed') switchProject(project); }); },
    onCreateScript: (title: string, initialContent?: string) => { void createAndOpenScript(title, initialContent); },
    onImportScript: () => fileInputRef.current?.click(),
    onTitlePage: () => setShowTitleEditor(true),
    templateChoices,
  };

  const leftNavEl = (
    <EditorLeftNav
      onCreateScript={(title: string, initialContent?: string) => { void createAndOpenScript(title, initialContent); if (isMobile) closeSheet(); }}
      onImportScript={() => fileInputRef.current?.click()}
      onTitlePage={() => setShowTitleEditor(true)}
      templateChoices={templateChoices}
      fileInputRef={fileInputRef} handleImportFile={handleImportFile}
      scenesList={scenesList} sceneWordCounts={sceneWordCounts}
      sceneRuntimes={timing.scenes.map((x) => x.runtime)} sceneEighths={timing.scenes.map((x) => x.eighths)}
      currentSceneIdx={currentSceneIdx}
      sceneTypeColor={sceneTypeColor} sceneCharMap={sceneCharMap}
      actStructure={actStructure}
      jumpToScene={(i: number) => { jumpToScene(i); if (isMobile) closeSheet(); }} reorderScenes={reorderScenes}
      dragSceneIdx={dragSceneIdx} setDragSceneIdx={setDragSceneIdx}
      dropSceneIdx={dropSceneIdx} setDropSceneIdx={setDropSceneIdx}
    />
  );

  // The open script's own project (the header's active project may be another one).
  const scriptProject = projects.find((p) => p.id === currentScript?.project_id) ?? null;

  const rightPanelsEl = (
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
        sceneWordCounts={sceneWordCounts} sceneRuntimes={timing.scenes.map((s) => s.runtime)} sceneCharMap={sceneCharMap}
        insertElement={insertElement}
        writingPanel={<WritingLoopPanel loop={writing} sprint={sprint} toast={toast} />}
        typewriterMode={typewriterMode} setTypewriterMode={setTypewriterMode}
        nightModePreview={nightModePreview} setNightModePreview={setNightModePreview}
        analyticsInitiallyOpen={initialPanel === 'script'}
        handleLockRevision={handleLockRevision} revisions={revisions}
        onCompare={() => setShowCompare(true)}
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
            sceneCharMap={sceneCharMap} currentSceneIdx={currentSceneIdx} lintIssues={lintIssues}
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
              start: startTableRead, pause: pauseTableRead, resume: resumeTableRead, stop: stopTableRead,
            }}
            sceneLabel={currentSceneIdx >= 0 && parsedScenes[currentSceneIdx] ? `Scene ${currentSceneIdx + 1}` : null}
            sceneBody={currentSceneIdx >= 0 && parsedScenes[currentSceneIdx] ? lines.slice(parsedScenes[currentSceneIdx].startIndex + 1, parsedScenes[currentSceneIdx].endIndex + 1).map((l) => l.text).join('\n') : ''}
            timeOfDay={currentSceneIdx >= 0 ? parsedScenes[currentSceneIdx]?.timeOfDay ?? '' : ''}
            projectId={activeProject?.id ?? null} userId={sessionUser?.id ?? null}
            sceneId={currentSceneIdx >= 0 ? sceneIndex.rows[currentSceneIdx]?.id ?? null : null}
            refs={projectAudioRefs} onRefsChanged={setProjectAudioRefs} playRef={playAudioRef} canTag={canTagMusic}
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
            context={currentSceneIdx >= 0 && parsedScenes[currentSceneIdx] ? `Scene ${currentSceneIdx + 1} · ${parsedScenes[currentSceneIdx].heading}`.slice(0, 200) : null}
          />
        }
        referencesPanel={
          <SceneReferencesPanel
            projectId={currentScript?.project_id ?? null}
            userId={sessionUser?.id ?? null}
            sceneNumber={currentSceneIdx >= 0 ? currentSceneIdx + 1 : null}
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

  return (
    <div style={{ ...(typing ? { position: 'fixed', top: phone.offset, left: 0, right: 0, height: phone.height, paddingTop: 'var(--mc-safe-top)', paddingBottom: activeView === 'write' && !focusMode ? stripH : 0 /* room for the writing strip, measured */, paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' } : { height: '100dvh', ...(isMobile ? { paddingBottom: phone.landscape ? 'calc(var(--mc-chrome-room-landscape) + var(--mc-safe-bottom))' : 'calc(var(--mc-chrome-room) + var(--mc-safe-bottom))' /* the island's room: the page's own foot is not added to a one-screen editor (globals.css) */ } : {}) }), boxSizing: 'border-box', overflow: 'hidden', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', flexDirection: 'column' }}>
      <h1 className="sr-only">ScriptOS{currentScript?.title ? ` — ${currentScript.title}` : ''}</h1>
      {/* Until the first script is in, the route's loading frame covers the editor: an editor without a script is an
          empty "Untitled Script" with no scenes, which reads as the script having been lost (owner's walk, Dec 12).
          It covers rather than replaces, so the editor's tree and refs are mounted and ready when the script lands. */}
      {!currentScript && !scriptSettled && <div style={{ position: 'fixed', inset: 0, zIndex: 50 }}><EditorLoading /></div>}

      {!focusMode && !(phone.landscape && typing) && (isMobile
        ? <PhoneEditorBar ctx={editorCtx} slim={phone.landscape && typing} onScripts={() => setSheet('scripts')} onViews={() => setSheet('views')} onTools={() => { setRightPanel('scene'); setSheet('tools'); }} onMore={() => setSheet('more')} />
        : <EditorHeader ctx={editorCtx} />)}

      <AnimatePresence>
        {showFindReplace && (
          <FindReplaceBar
            findText={findText} setFindText={setFindText}
            replaceText={replaceText} setReplaceText={setReplaceText}
            matchCase={matchCase} setMatchCase={setMatchCase}
            findCount={findCount}
            onReplaceOne={handleFindReplaceOne}
            onReplaceAll={handleFindReplace}
            onClose={() => setShowFindReplace(false)}
          />
        )}
      </AnimatePresence>

      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative' }}>

        {/* On a phone the panels are bottom sheets (below), so there is no drawer to dim. */}

        <AnimatePresence>
          {showSidebar && !focusMode && !isMobile && (
            <motion.div
              initial={{ x: -rails.widths.left, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -rails.widths.left, opacity: 0 }}
              transition={{ duration: DUR.slow, ease: EASE_EXPO }}
              style={{
                width: rails.widths.left,
                background: 'var(--surface)',
                borderRight: '1px solid rgba(var(--ink-rgb), 0.05)',
                display: 'flex', flexDirection: 'column', flexShrink: 0, position: 'relative',
                containerType: 'inline-size',
              }}
            >
              {leftNavEl}
              <PanelResizeHandle side="left" width={rails.widths.left} otherWidth={showRightSidebar ? rails.widths.right : 0} viewportW={rails.vw} onWidth={(w) => rails.setWidth('left', w)} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* The island floats over the page column alone, so only it makes room; the panels either side run to the foot of the screen. */}
        <div className="mc-editor-center" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', boxSizing: 'border-box', paddingBottom: isMobile ? 0 : 'var(--taskbar-height, 0px)' /* a phone reserves the island's room once, below the status line (the root's padding) */, background: 'var(--bg)', position: 'relative' }}>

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
              projectId={activeProject.id} projectType={activeProject.project_type ?? activeProject.type}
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
              sceneWordCounts={sceneWordCounts} sceneRuntimes={timing.scenes.map((s) => s.runtime)} dragSceneIdx={dragSceneIdx} setDragSceneIdx={setDragSceneIdx}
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

        </div>

        <AnimatePresence>
          {showRightSidebar && !focusMode && !isMobile && (
            <motion.div
              initial={{ x: rails.widths.right, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: rails.widths.right, opacity: 0 }}
              transition={{ duration: DUR.slow, ease: EASE_EXPO }}
              style={{ width: rails.widths.right, maxWidth: '86vw', background: 'var(--surface)', borderLeft: '1px solid rgba(var(--ink-rgb), 0.05)', display: 'flex', flexDirection: 'column', overflowY: 'hidden', overflowX: 'hidden', position: 'relative', flexShrink: 0, containerType: 'inline-size' }}
            >
              <PanelResizeHandle side="right" width={rails.widths.right} otherWidth={showSidebar ? rails.widths.left : 0} viewportW={rails.vw} onWidth={(w) => rails.setWidth('right', w)} />
              {rightPanelsEl}
            </motion.div>
          )}
        </AnimatePresence>

      </div>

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

      <EditorStatusBar
        sprint={sprint}
        pageEst={pageEst} sceneCount={scenesList.length} wordCount={wordCount}
        collaborators={collaborators} isSyncing={isSyncing} hidden={typing}
      />

      {typing && !focusMode && activeView === 'write' && (
        <PhoneToolStrip
          edge={phone.offset + phone.height} resting={seenKeyboard <= 120} compact={phone.landscape} onHeight={setStripH}
          current={lines[cursorLine]?.type} setType={setElement} cycle={cycleElement} undo={undo} redo={redo}
          prevScene={() => jumpToScene(Math.max(0, currentSceneIdx - 1))} nextScene={() => jumpToScene(Math.min(scenesList.length - 1, Math.max(0, currentSceneIdx + 1)))}
          find={() => setShowFindReplace(true)} notes={openNotes} tools={() => { setRightPanel('scene'); setSheet('tools'); }} more={() => setSheet('more')}
          hideKeyboard={() => (document.activeElement as HTMLElement | null)?.blur?.()}
          above={!phone.landscape ? <PhoneSyncLine inline /> : undefined}
        />
      )}
      {isMobile && (
        <>
          <BottomSheet open={sheet === 'scripts'} onClose={closeSheet} title="Project, script and scenes" keyboard={phone.keyboard} full>
            <PhoneIdentitySheet ctx={editorCtx} scenes={leftNavEl} onClose={closeSheet} />
          </BottomSheet>
          <BottomSheet open={sheet === 'views'} onClose={closeSheet} title="View" keyboard={phone.keyboard}>
            <div role="group" aria-label="View" style={{ display: 'grid', gap: 8 }}>
              {(Object.keys(VIEW_LABELS) as Array<keyof typeof VIEW_LABELS>).map((v) => (
                <button key={v} type="button" aria-pressed={activeView === v} onClick={() => { setActiveView(v); closeSheet(); }}
                  style={{ minHeight: 48, textAlign: 'left', padding: '0 16px', borderRadius: 14, fontSize: 16, cursor: 'pointer', border: '1px solid rgba(var(--ink-rgb), 0.12)', background: activeView === v ? 'var(--accent)' : 'transparent', color: activeView === v ? 'var(--on-accent)' : 'var(--fg)' }}>{VIEW_LABELS[v]}</button>
              ))}
            </div>
          </BottomSheet>
          <BottomSheet open={sheet === 'tools'} onClose={closeSheet} title="Tools" keyboard={phone.keyboard} full>{rightPanelsEl}</BottomSheet>
          <BottomSheet open={sheet === 'more'} onClose={closeSheet} title="More" keyboard={phone.keyboard}>
            <div style={{ display: 'grid', gap: 8 }}>
              {[
                { label: saving ? 'Saving…' : 'Save now', run: () => { void handleSave(); } },
                { label: 'Find and replace', run: () => setShowFindReplace(true) },
                { label: 'Character bible', run: () => setShowCharBible(true) },
                { label: 'Focus mode', run: () => setFocusMode(true) },
                ...exportChoicesFor(currentScript?.format).map((fmt) => ({ label: `Export ${exportChoiceLabel(fmt)}`, run: () => handleExport(fmt) })),
              ].map((a) => (
                <Button key={a.label} type="button" onClick={() => { closeSheet(); a.run(); }}
                  variant="ghost" size="sm" style={{ textAlign: 'left' }}>{a.label}</Button>
              ))}
              <div style={{ minHeight: 48, display: 'flex', alignItems: 'center' }}>
                <ShareScriptButton script={currentScript} projectCreatorId={activeProject?.id === currentScript?.project_id ? activeProject?.creator_id : null} />
              </div>
            </div>
          </BottomSheet>
        </>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        textarea::placeholder { color: rgba(var(--fg-rgb), 0.15); }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(var(--ink-rgb), 0.1); border-radius: 4px; }
      `}</style>
    </div>
  );
}
