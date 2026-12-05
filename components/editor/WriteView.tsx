'use client';
import { SCRIPT_TEXT_HINTS } from './textHints';
import { matchChord } from '@/lib/os/chords';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  ArrowLeft, Save, Download, FileText, Plus, ChevronDown, Loader, Wand2,
  Book, Clock, Users, AlertCircle, FileUp, Settings, HelpCircle, History,
  Maximize, Minimize, LayoutDashboard, Type, List, Target, Play, Pause,
  Tags, Bookmark, MessageSquare, SplitSquareHorizontal, Edit3,
  Search, Replace, X, BarChart3, Lock, ClipboardList, Archive
} from 'lucide-react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { parseScript } from '@/lib/scriptos/parser';
import { saveScript, getAllScripts, createNewScript, importScriptFromText, type StoredScript } from '@/lib/scriptos/storage';
import { exportScriptAsText, exportScriptAsFdx, exportScriptAsPdf } from '@/lib/scriptos/export';
import { REVISION_COLORS, getRevisions, createRevision, fetchRevisionsDB, createRevisionDB, type Revision } from '@/lib/scriptos/revisions';
import { analyzeCharacters, type CharacterStats } from '@/lib/scriptos/characters';
import { loadTitlePage, saveTitlePage, getDefaultTitlePage, type TitlePage } from '@/lib/scriptos/titlepage';
import { loadCharacterProfiles, saveCharacterProfiles, mergeProfiles, type CharacterProfile } from '@/lib/scriptos/bible';
import type { ScriptLine, LineType } from '@/lib/scriptos/types';
import { useToast } from '@/components/ui/Toast';
import { useProject } from '@/lib/os';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { supabase } from '@/lib/supabase/client';
import { useOSGate } from '@/lib/os';
import { getCastingsForProject, setCasting, removeCasting, type Casting } from '@/lib/supabase/casting';
import { listAnnotations, addAnnotation, deleteAnnotation, ANNOTATION_META, ANNOTATION_TYPES, type ScriptAnnotation, type AnnotationType } from '@/lib/supabase/annotations';
import { logAuditAction } from '@/lib/supabase/audit';
import { getProjectCrew, type CrewMember } from '@/lib/supabase/crew-management';
import { getTableReadEngine, isTableReadSupported, type TableReadEngine } from '@/lib/scriptos/tableRead';
import { usePillStage } from '@/lib/os/PillContext';
import { FindReplaceBar, GoToSceneModal } from '@/components/editor/EditorModals';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { BoardView, OutlineView } from '@/components/editor/EditorCenterViews';
import { TYPE_COLORS } from '@/components/editor/editorConstants';
import { emphasisSegments } from '@/lib/scriptos/emphasis';
import { CARD_COLORS, getSceneType, sceneTypeColor } from '@/lib/scriptos/sceneVisuals';
import { EditorRightPanels, type RightPanelTab } from '@/components/editor/EditorSidePanels';
import { EditorLeftNav } from '@/components/editor/EditorLeftNav';
import { EditorErrorBoundary } from '@/components/editor/EditorErrorBoundary';
import { awaitOSUser } from '@/lib/os';
import {
  PRINT_COLORS, TEMPLATES, PLACEHOLDER, TRANSITIONS, ELEMENT_STATUS,
  MAX_HISTORY, TAB_TYPE_CYCLE, stripLineDecoration, toSentenceCase,
  transformLineForType, LinePreview,
} from '@/components/editor/editorPageParts';
import type { EditorCtx } from './editorCtx';
import { segments, type Mark } from '@/lib/breakdown/marks';
import type { CaretContext } from './breakdown/useEditorBreakdown';
import { TagBar } from './breakdown/TagBar';
import { readable } from '@/lib/util/color';
import { CutNoteMarkers } from './CutNoteMarkers';
import { SceneGutter } from './SceneGutter';
import { MultiCaretLayer } from './MultiCaretLayer';
import { CueCardOverlay } from './CueCardOverlay';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { CopyEditor } from '@/components/ad/CopyEditor';

const EDITOR_CHAR_WIDTH = 9.6; // Courier Prime at 16px

function markStyle(m: Mark): React.CSSProperties {
  const c = readable(m.color);
  return m.kind === 'tag'
    ? { background: `${m.color}33`, boxShadow: `inset 0 -2px 0 ${c}`, borderRadius: 4 }
    : { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: c, textDecorationThickness: 2, textUnderlineOffset: 4 };
}

const NO_ANNOTATIONS: ScriptAnnotation[] = [];

/**
 * A line's text in the highlight layer: its breakdown marks, or else its Fountain emphasis. Memoised on the text and the
 * marks, so a keystroke on one line of a long script rebuilds that line's spans, not every line's.
 */
const LineText = React.memo(function LineText({ text, marks }: { text: string; marks: Mark[] | undefined }) {
  if (!text.length) return <>{' '}</>;
  if (marks) {
    return <>{segments(text, marks).map((seg, si) => seg.mark
      ? <span key={si} style={markStyle(seg.mark)}>{seg.text}</span>
      : <React.Fragment key={si}>{seg.text}</React.Fragment>)}</>;
  }
  return <EmphasisLine text={text} />;
});

/**
 * A line with its Fountain emphasis drawn (bold, italic, underline; the * and _
 * markers dimmed). Same characters as the textarea above it, and the script
 * font is monospaced in every face, so the caret stays on its letter.
 */
function EmphasisLine({ text }: { text: string }) {
  const segs = emphasisSegments(text);
  if (segs.length === 1 && !segs[0].bold && !segs[0].italic && !segs[0].underline && !segs[0].marker) return <>{text}</>;
  return (
    <span data-emphasis-line>
      {segs.map((s, i) => (
        <span
          key={i}
          data-emphasis={s.marker ? 'marker' : [s.bold && 'bold', s.italic && 'italic', s.underline && 'underline'].filter(Boolean).join(' ') || undefined}
          style={{
            fontWeight: s.bold ? 700 : undefined,
            fontStyle: s.italic ? 'italic' : undefined,
            textDecoration: s.underline && !s.marker ? 'underline' : undefined,
            textUnderlineOffset: s.underline ? 3 : undefined,
            opacity: s.marker ? 0.35 : undefined,
          }}
        >{s.text}</span>
      ))}
    </span>
  );
}

/** The page margin around the script: 80 px a side on a desk, shrinking to 36 px on a phone (it was 80 px of a 393 px screen on each side, leaving a
 *  column about 230 px wide) and 24-60 px above, so a screen held sideways keeps its lines. The highlight layer and the textarea overlay each other
 *  and must use this same value. */
const PAGE_PADDING = 'clamp(24px, 6vh, 60px) clamp(36px, 8vw, 80px)';

export function WriteView({ ctx }: { ctx: EditorCtx }) {
  const { bd, openBreakdown } = ctx;
  const [tagAt, setTagAt] = useState<{ ctx: CaretContext; top: number; left: number } | null>(null);
  const showMarks = bd.enabled && bd.mode;
  useOnChange(showMarks, (on) => { if (!on) setTagAt(null); });

  /** Where the caret or selection is, for the tag bar (breakdown mode only). */
  const updateTagBar = (ta: HTMLTextAreaElement) => {
    if (!showMarks) return;
    const c = bd.caretContext(ta.value, ta.selectionStart, ta.selectionEnd);
    const lineEl = ctx.highlightRef.current?.children[c.line] as HTMLElement | undefined;
    if ((!c.selection && !c.mark) || c.sceneIdx < 0 || !lineEl) { setTagAt(null); return; }
    const col = ta.selectionStart - (ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1);
    setTagAt({
      ctx: c,
      top: lineEl.offsetTop - (ctx.highlightRef.current?.scrollTop ?? 0) + lineEl.offsetHeight + 6,
      // Under the selection, kept inside the page (the bar is up to 520px wide).
      left: Math.max(16, Math.min(lineEl.offsetLeft + col * EDITOR_CHAR_WIDTH - 24, (ctx.highlightRef.current?.clientWidth ?? 900) - 536)),
    });
  };

  const tagSelection = (categoryId: string) => {
    if (!tagAt?.ctx.selection) return;
    void bd.tagText(tagAt.ctx.sceneIdx, tagAt.ctx.selection, categoryId);
    setTagAt(null);
  };
  const acceptMark = (m: Mark, categoryId: string) => {
    if (!tagAt) return;
    void bd.tagText(tagAt.ctx.sceneIdx, m.name, categoryId);
    setTagAt(null);
  };
  const dropMark = (m: Mark) => {
    if (!tagAt) return;
    if (m.kind === 'tag' && m.elementId) void bd.untag(tagAt.ctx.sceneIdx, m.elementId);
    else void bd.dismiss(m.name);
    setTagAt(null);
  };

  /** Breakdown shortcuts; true when handled. */
  const breakdownKeys = (e: React.KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (matchChord(e, 'editor')?.id === 'editor.tagmode') {
      e.preventDefault();
      if (!bd.enabled) { openBreakdown(); return true; }
      bd.setMode(!bd.mode);
      return true;
    }
    if (!showMarks || !tagAt) return false;
    const cats = bd.state.categories.rows;
    if (e.key === 'Escape') { e.preventDefault(); setTagAt(null); return true; }
    if (e.altKey && /^Digit[1-9]$/.test(e.code) && tagAt.ctx.selection) {
      const cat = cats[Number(e.code.slice(5)) - 1];
      if (cat) { e.preventDefault(); tagSelection(cat.id); return true; }
    }
    const m = tagAt.ctx.mark;
    if (e.altKey && e.key === 'Enter' && m?.kind === 'suggestion') { e.preventDefault(); acceptMark(m, m.categoryId); return true; }
    if (e.altKey && e.key === 'Backspace' && m) { e.preventDefault(); dropMark(m); return true; }
    return false;
  };

  const { annotationDraft, annotations, broadcastCursor, content, cursorLine, focusMode, handleEditorChange, handleEditorKeyDown, highlightRef, lines, pauseTableRead, removeAnnotation, resumeTableRead, revisionMode, setAnnotationDraft, setCursorLine, startTableRead, stopTableRead, submitAnnotation, tableReadLineIdx, tableReadPlaying, textareaRef, typewriterMode } = ctx;
  if (ctx.currentScript?.format === 'copy' && ctx.currentScript.project_id) {
    return <CopyEditor projectId={ctx.currentScript.project_id} scriptId={ctx.currentScript.id} content={content} onChange={ctx.handleCopyChange} />;
  }
  // Margin notes by line, once per render (a filter per line was lines × notes on every keystroke).
  const annotationsByLine = new Map<number, ScriptAnnotation[]>();
  for (const a of annotations as ScriptAnnotation[]) { const l = annotationsByLine.get(a.line_index); if (l) l.push(a); else annotationsByLine.set(a.line_index, [a]); }
  return (

            <div data-frost="off" style={{ flex: 1, position: 'relative', width: '100%', maxWidth: 900, margin: '0 auto' }}>
              <div
                ref={highlightRef}
                aria-hidden
                style={{
                  position: 'absolute', inset: 0, overflow: 'hidden',
                  padding: focusMode ? '100px 10%' : PAGE_PADDING, paddingBottom: typewriterMode ? '60vh' : '60px',
                  fontFamily: 'var(--script)', fontSize: 16, lineHeight: 1.6,
                  whiteSpace: 'pre-wrap', wordBreak: 'break-word', pointerEvents: 'none',
                }}
              >
                {content.split('\n').map((lineText: any, i: number) => {
                  const type = lines[i]?.type;
                  const color = (type && TYPE_COLORS[type]) || (revisionMode ? 'var(--info)' : 'var(--fg)');
                  const bold = type === 'slug' || type === 'character' || type === 'transition';
                  const isReadingLine = tableReadLineIdx === i;
                  const isCurrentLine = i === cursorLine;
                  const lineAnnotations = annotationsByLine.get(i) ?? NO_ANNOTATIONS;
                  return (
                    <div key={i} style={{
                      position: 'relative',
                      color, fontWeight: bold ? 700 : 400,
                      background: isReadingLine ? 'rgba(232, 67, 26,0.14)' : isCurrentLine ? 'rgba(var(--ink-rgb), 0.035)' : undefined,
                      boxShadow: isReadingLine ? 'inset 3px 0 0 var(--accent)' : isCurrentLine ? 'inset 2px 0 0 rgba(var(--ink-rgb), 0.25)' : undefined,
                    }}>
                      <LineText text={lineText} marks={showMarks ? bd.view.marks.get(i) : undefined} />
                      {lineAnnotations.map((a: any, ai: number) => {
                        const meta = ANNOTATION_META[a.type as keyof typeof ANNOTATION_META];
                        return (
                          <span
                            key={a.id}
                            title={`${meta.label}: ${a.text}\nRoutes to: ${meta.routesTo}\n(click to remove)`}
                            onClick={() => removeAnnotation(a.id)}
                            style={{
                              position: 'absolute', left: -22 - ai * 14, top: 3, width: 9, height: 9, borderRadius: '50%',
                              background: meta.color, boxShadow: `0 0 6px ${meta.color}99`, cursor: 'pointer', pointerEvents: 'auto',
                            }}
                          />
                        );
                      })}
                      {isCurrentLine && !annotationDraft && (
                        <span
                          onClick={() => setAnnotationDraft({ line: i, type: 'note', text: '' })}
                          title="Add margin note"
                          style={{
                            position: 'absolute', left: -22, top: 2, width: 11, height: 11, borderRadius: '50%',
                            border: '1px dashed rgba(var(--ink-rgb), 0.35)', color: 'var(--fg-dim)',
                            fontSize: 'max(9px, var(--mc-min-font, 0px))', lineHeight: '10px', textAlign: 'center', cursor: 'pointer', pointerEvents: 'auto',
                          }}
                        >+</span>
                      )}
                      {isCurrentLine && annotationDraft?.line === i && (
                        <div
                          style={{
                            position: 'absolute', left: -22, top: 18, zIndex: 30, width: 220,
                            background: 'var(--surface)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8,
                            padding: 10, pointerEvents: 'auto', boxShadow: '0 12px 30px rgba(0,0,0,0.5)',
                          }}
                          onClick={e => e.stopPropagation()}
                        >
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                            {ANNOTATION_TYPES.map(t => (
                              <button
                                key={t}
                                onClick={() => setAnnotationDraft((d: any) => d ? { ...d, type: t } : d)}
                                style={{
                                  fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                                  padding: '3px 7px', borderRadius: 9999, cursor: 'pointer',
                                  background: annotationDraft.type === t ? `${ANNOTATION_META[t].color}2e` : 'rgba(var(--ink-rgb), 0.04)',
                                  border: `1px solid ${annotationDraft.type === t ? ANNOTATION_META[t].color : 'var(--fg-dim)'}`,
                                  color: annotationDraft.type === t ? ANNOTATION_META[t].color : 'var(--fg-dim)',
                                }}
                              >{ANNOTATION_META[t].label}</button>
                            ))}
                          </div>
                          <input
                            autoFocus
                            value={annotationDraft.text}
                            onChange={e => setAnnotationDraft((d: any) => d ? { ...d, text: e.target.value } : d)}
                            onKeyDown={e => { if (e.key === 'Enter') submitAnnotation(); if (e.key === 'Escape') setAnnotationDraft(null); }}
                            placeholder={`Routes to ${ANNOTATION_META[annotationDraft.type as keyof typeof ANNOTATION_META].routesTo}...`}
                            style={{ width: '100%', padding: '6px 8px', background: 'var(--bg-2)', border: '1px solid rgba(var(--ink-rgb), 0.1)', borderRadius: 8, color: 'var(--fg-strong)', fontSize: 11, marginBottom: 8 }}
                          />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={submitAnnotation} disabled={!annotationDraft.text.trim()} style={{ flex: 1, background: 'rgba(16,185,129,0.18)', border: '1px solid rgba(16,185,129,0.4)', color: 'var(--ok)', borderRadius: 8, padding: '5px', cursor: 'pointer', fontSize: 11 }}>Add</button>
                            <button onClick={() => setAnnotationDraft(null)} style={{ background: 'none', border: '1px solid rgba(var(--ink-rgb), 0.1)', color: 'var(--fg-dim)', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 11 }}>Cancel</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <textarea
                className="mc-script-area"
                data-cursor="text"
                ref={textareaRef}
                value={content}
                onChange={e => { setTagAt(null); handleEditorChange(e); }}
                onKeyDown={e => { if (!breakdownKeys(e)) handleEditorKeyDown(e); }}
                onSelect={e => {
                  const ta = e.target as HTMLTextAreaElement;
                  broadcastCursor(ta.selectionStart);
                  setCursorLine(ta.value.substring(0, ta.selectionStart).split('\n').length - 1);
                  updateTagBar(ta);
                }}
                onScroll={e => { if (highlightRef.current) highlightRef.current.scrollTop = e.currentTarget.scrollTop; setTagAt(null); }}
                onMouseDown={ctx.multi.onMouseDown}
                onMouseUp={e => { ctx.multi.onMouseUp(e); updateTagBar(e.currentTarget); }}
                onCopy={ctx.multi.onCopy}
                onCut={ctx.multi.onCut}
                onPaste={ctx.multi.onPaste}
                onKeyUp={e => { if (e.shiftKey || e.key.startsWith('Arrow')) updateTagBar(e.currentTarget); }}
                aria-label="Script"
                aria-describedby={showMarks ? 'tag-mode-help' : undefined}
                placeholder={PLACEHOLDER}
                {...SCRIPT_TEXT_HINTS}
                style={{
                  position: 'absolute', inset: 0,
                  padding: focusMode ? '100px 10%' : PAGE_PADDING, paddingBottom: typewriterMode ? '60vh' : '60px', width: '100%',
                  background: 'transparent', border: 'none', color: 'transparent', caretColor: revisionMode ? 'var(--accent)' : 'var(--fg)',
                  fontFamily: 'var(--script)', fontSize: 16, lineHeight: 1.6,
                  resize: 'none', outline: 'none',
                }}
              />
              {ctx.multi.active && <MultiCaretLayer textareaRef={textareaRef} text={content} ranges={ctx.multi.ranges} />}
              <SceneGutter items={ctx.gutter} highlightRef={highlightRef} textareaRef={textareaRef} content={content} />
              <CueCardOverlay card={ctx.cue.card} line={ctx.cue.line} highlightRef={highlightRef} textareaRef={textareaRef} content={content} />
              <CutNoteMarkers
                byLine={ctx.cutNotes.byLine} highlightRef={highlightRef} textareaRef={textareaRef} content={content}
                openLine={ctx.cutNotes.openLine} setOpenLine={ctx.cutNotes.setOpenLine}
                onResolve={ctx.cutNotes.resolve} canResolve={ctx.cutNotes.canResolve}
              />

              {showMarks && tagAt && (
                <TagBar
                  top={tagAt.top} left={tagAt.left}
                  selection={tagAt.ctx.selection} mark={tagAt.ctx.mark}
                  categories={bd.state.categories.rows}
                  onTag={(_, c) => tagSelection(c.id)}
                  onAccept={acceptMark}
                  onDismiss={dropMark}
                  onUntag={dropMark}
                  onOpen={(m) => { setTagAt(null); openBreakdown(m.elementId ?? null); }}
                  onClose={() => setTagAt(null)}
                />
              )}

              {showMarks && !focusMode && (
                <div id="tag-mode-help" style={{
                  position: 'absolute', top: 16, left: 16, zIndex: 5,
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: 'var(--surface)', border: '1px solid rgba(232,67,26,0.35)',
                  borderRadius: 20, padding: '6px 12px', backdropFilter: 'blur(12px)',
                  fontFamily: 'var(--mono)', fontSize: 'max(9.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)',
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} aria-hidden />
                  Tag mode — select words to tag them · underlined words are suggestions
                  <button type="button" onClick={() => bd.setMode(false)} style={{ background: 'none', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 'max(9.5px, var(--mc-min-font, 0px))', textDecoration: 'underline' }}>Exit</button>
                </div>
              )}

              {!focusMode && tableReadLineIdx != null && (
                <div data-hide-when-typing style={{
                  position: 'absolute', top: 16, right: 16, zIndex: 5,
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: 'var(--surface)', border: '1px solid rgba(var(--ink-rgb), 0.08)',
                  borderRadius: 20, padding: '6px 10px', backdropFilter: 'blur(12px)',
                }}>
                  <button type="button" aria-label={tableReadPlaying ? 'Pause table read' : 'Resume table read'}
                    onClick={() => (tableReadPlaying ? pauseTableRead() : (tableReadLineIdx != null ? resumeTableRead() : startTableRead(0)))}
                    title={tableReadPlaying ? 'Pause table read' : 'Play table read'}
                    style={{ background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    {tableReadPlaying ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  {tableReadLineIdx != null && (
                    <button aria-label="Stop table read"
                      onClick={stopTableRead}
                      title="Stop table read"
                      style={{ background: 'transparent', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                      <X size={14} />
                    </button>
                  )}
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 'max(9px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', textTransform: 'var(--caps)' }}>
                    Table Read
                  </span>
                </div>
              )}

              {!focusMode && (() => {
                const currentType = lines[cursorLine]?.type || 'empty';
                const status = ELEMENT_STATUS[currentType] || ELEMENT_STATUS.empty;
                const color = TYPE_COLORS[currentType] || 'rgba(var(--fg-rgb), 0.6)';
                return (
                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 4,
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '6px 16px', background: 'var(--bg-2)', borderTop: '1px solid rgba(var(--ink-rgb), 0.06)',
                    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
                  }}>
                    <span style={{ color, textTransform: 'var(--caps)', fontWeight: 700 }}>{status.label}</span>
                    <span style={{ color: 'var(--fg-dim)' }}>{status.hint}</span>
                  </div>
                );
              })()}
            </div>
          
  );
}
