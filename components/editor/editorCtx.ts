import type { Project } from '@/lib/os';
import type { ScriptChoice } from '@/lib/scriptos/storage';
import type { LineCutNote } from '@/lib/studio';
import type { PlacedNote } from '@/lib/studio/cutlines';
import type { GutterItem } from '@/lib/film/gutter';
import type { CueCard } from '@/lib/film/cue';
import type { MultiCursor } from './useMultiCursor';
import type { EditorBreakdown } from './breakdown/useEditorBreakdown';

export interface EditorCtx {
  /** Several carets at once (wishlist 4.7). */
  multi: MultiCursor;
  /** Tools this project has reached (a personal script has them all): revisions, breakdown. */
  tools: { revisions: boolean; breakdown: boolean };
  /** Cut notes pinned to lines (Studio › Post), by line index. */
  cutNotes: {
    byLine: Map<number, PlacedNote<LineCutNote>[]>;
    openLine: number | null;
    setOpenLine: (line: number | null) => void;
    resolve: (note: LineCutNote, resolved: boolean) => void;
    canResolve: boolean;
  };
  /** When in the story each scene is, and its shoot day — the left margin (read only). */
  gutter: GutterItem[];
  /** The character whose cue the caret is on, the line it is on, and its verbs. */
  cue: { card: CueCard | null; line: number; onOpenBible: (name: string) => void; onFirstLine: (name: string) => void };
  bd: EditorBreakdown;
  openBreakdown: (elementId?: string | null) => void;
  /** Open Find & replace (header button; the island no longer carries it). */
  openFind: () => void;
  /** Open the notes rail on its composer (header button). */
  openNotes: () => void;
  activeProject: any;
  activeView: any;
  annotationDraft: any;
  annotations: any;
  broadcastCursor: any;
  content: any;
  currentSceneIdx: any;
  currentScript: any;
  cursorLine: any;
  focusMode: any;
  handleEditorChange: any;
  handleCopyChange: (value: string) => void;
  handleEditorKeyDown: any;
  handleExport: any;
  handleLockRevision: any;
  handleNormalize: any;
  handleSave: any;
  highlightRef: any;
  lines: any;
  nightModePreview: any;
  pauseTableRead: any;
  removeAnnotation: any;
  resumeTableRead: any;
  revisionMode: any;
  saving: any;
  sceneWordCounts: any;
  scenesList: any;
  sessionWordsWritten: any;
  setActiveView: any;
  setAnnotationDraft: any;
  setCurrentScript: any;
  setCursorLine: any;
  setFocusMode: any;
  setRevisionMode: any;
  setShowCharBible: any;
  setShowFormatMenu: any;
  setShowRightSidebar: any;
  setShowSidebar: any;
  showFormatMenu: any;
  showRightSidebar: any;
  showSceneNumbers: any;
  showSidebar: any;
  showWatermark: any;
  startTableRead: any;
  stopTableRead: any;
  submitAnnotation: any;
  tableReadLineIdx: any;
  tableReadPlaying: any;
  textareaRef: any;
  titlePage: any;
  toggleDualDialogue: any;
  typewriterMode: any;
  /** Identity block + pickers (Dec 12): every project, this project's scripts, and the switch verbs. */
  projects: Project[];
  /** The project list has not arrived yet: an empty list is not "no projects". */
  projectsLoading?: boolean;
  scriptChoices: ScriptChoice[];
  notesCount: number;
  syncPending: boolean;
  onOpenScript: (id: string) => void;
  onSwitchProject: (project: Project) => void;
  /** Create a script here (blank or from a template) and open it, flushing first. */
  onCreateScript: (title: string, initialContent?: string) => void;
  onImportScript: () => void;
  onTitlePage: () => void;
  templateChoices: { key: string; label: string; description: string; content: string }[];
}
