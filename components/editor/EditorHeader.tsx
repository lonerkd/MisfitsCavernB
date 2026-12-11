'use client';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, Save, Download, FileText, Plus, ChevronDown, Loader, Wand2,
  Book, Clock, Users, AlertCircle, FileUp, Settings, HelpCircle, History,
  Maximize, Minimize, LayoutDashboard, Type, List, Target, Play, Pause,
  Tags, Bookmark, MessageSquare, SplitSquareHorizontal, Edit3,
  Search, Replace, X, BarChart3, Lock, ClipboardList, Archive
} from 'lucide-react';
import Link from 'next/link';
import { ShareScriptButton } from './ShareScriptButton';
import { motion, AnimatePresence } from 'framer-motion';
import { parseScript } from '@/lib/scriptos/parser';
import { saveScript, getAllScripts, createNewScript, importScriptFromText, type StoredScript } from '@/lib/scriptos/storage';
import { exportScriptAsText, exportScriptAsFdx, exportScriptAsPdf, exportChoicesFor, exportChoiceLabel } from '@/lib/scriptos/export';
import { REVISION_COLORS, getRevisions, createRevision, fetchRevisionsDB, createRevisionDB, type Revision } from '@/lib/scriptos/revisions';
import { analyzeCharacters, type CharacterStats } from '@/lib/scriptos/characters';
import { loadTitlePage, saveTitlePage, getDefaultTitlePage, type TitlePage } from '@/lib/scriptos/titlepage';
import { loadCharacterProfiles, saveCharacterProfiles, mergeProfiles, type CharacterProfile } from '@/lib/scriptos/bible';
import type { ScriptLine, LineType } from '@/lib/scriptos/types';
import { useToast } from '@/components/ui/Toast';
import { useScriptSync } from '@/lib/scriptos/sync';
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

export function EditorHeader({ ctx }: { ctx: EditorCtx }) {
  const { tools, openFind, openNotes, activeProject, activeView, currentScript, handleExport, handleLockRevision, handleNormalize, handleSave, revisionMode, saving, sessionWordsWritten, setActiveView, setCurrentScript, setFocusMode, setRevisionMode, setShowCharBible, setShowFormatMenu, setShowRightSidebar, setShowSidebar, showFormatMenu, showRightSidebar, showSidebar, toggleDualDialogue } = ctx;
  // Where the Export menu opens (set from the button when it's pressed).
  const [menuAt, setMenuAt] = useState<{ top: number; right: number } | null>(null);
  return (
        <header className="mc-editor-header" style={{
          position: 'sticky', top: 0,
          background: 'var(--surface)',
          backdropFilter: 'blur(24px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.4)',
          borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)',
          padding: '0 20px',
          height: 58,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 100,
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Link href="/" aria-label="Back to home" style={{ color: 'var(--fg-muted)', transition: 'color 0.2s' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--fg)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--fg-muted)')}>
              <ArrowLeft size={18} />
            </Link>

            {activeProject && (
              <Link
                href={`/projects/${activeProject.id}`}
                title="Open this project's hub"
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
                  color: activeProject.accent_color || 'var(--accent)',
                  background: `${activeProject.accent_color || '#e8431a'}14`,
                  border: `1px solid ${activeProject.accent_color || '#e8431a'}30`,
                  padding: '4px 10px', borderRadius: 9999, textDecoration: 'none',
                  maxWidth: 160, overflow: 'hidden',
                }}
              >
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: activeProject.accent_color || '#e8431a', flexShrink: 0 }} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeProject.title}</span>
              </Link>
            )}

            <div style={{ width: 1, height: 24, background: 'var(--fill-strong)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 6px', background: 'rgba(var(--ink-rgb), 0.03)', borderRadius: 'var(--radius-sm)' }}>
                <button
                  type="button"
                  onClick={() => setShowSidebar(!showSidebar)}
                  className="link-btn"
                  aria-label={showSidebar ? 'Hide scene list' : 'Show scene list'}
                  aria-pressed={showSidebar}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 28, minHeight: 28 }}
                >
                  <List size={14} className="text-indigo-400" />
                </button>
                <input
                  aria-label="Script title"
                  value={currentScript?.title || ''}
                  onChange={async (e) => {
                    if (currentScript) {
                      const updated = { ...currentScript, title: e.target.value };
                      setCurrentScript(updated);
                      await saveScript(updated);
                    }
                  }}
                  placeholder="Untitled Script"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--fg-strong)',
                    fontSize: 14,
                    fontWeight: 700,
                    outline: 'none',
                    padding: '2px 4px',
                    borderRadius: 4,
                    width: 'auto',
                    minWidth: 120
                  }}
                  onFocus={(e) => e.target.style.background = 'rgba(var(--ink-rgb), 0.05)'}
                  onBlur={(e) => e.target.style.background = 'transparent'}
                />
              </div>

              {tools.revisions && <button type="button" aria-pressed={revisionMode} title="Toggle revision mode" style={{ fontSize: 11, fontFamily: 'var(--mono)', background: revisionMode ? 'rgba(var(--info-rgb), 0.1)' : 'rgba(var(--ink-rgb), 0.05)', color: revisionMode ? '#4db8ff' : 'var(--fg-dim)', padding: '4px 8px', borderRadius: 4, border: 'none', cursor: 'pointer' }} onClick={() => setRevisionMode(!revisionMode)}>
                {revisionMode ? 'Blue Revision' : 'Draft Mode'}
              </button>}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid var(--hairline)', borderRadius: 9999, padding: '3px 4px' }}>
            {([
              { id: 'write',   icon: Type,            label: 'Write'   },
              { id: 'board',   icon: LayoutDashboard, label: 'Board'   },
              { id: 'outline', icon: List,            label: 'Outline' },
              { id: 'preview', icon: FileText,        label: 'Preview' },
            ] as const).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => setActiveView(id)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 13px', borderRadius: 9999, fontSize: 11, fontWeight: 600,
                  letterSpacing: 'var(--caps-track)', border: 'none', cursor: 'pointer',
                  background: activeView === id ? 'rgba(var(--ink-rgb), 0.10)' : 'transparent',
                  color: activeView === id ? 'var(--fg)' : 'var(--fg-dim)',
                  fontFamily: 'var(--mono)',
                  transition: 'background 0.2s, color 0.2s',
                }}
              >
                <Icon size={11} style={{ verticalAlign: -1 }} /> {label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>

            {sessionWordsWritten > 0 && (
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--ok)', padding: '4px 8px', background: 'rgba(var(--ok-rgb), 0.1)', borderRadius: 4 }}>
                +{sessionWordsWritten}w
              </span>
            )}

            {[
              { icon: Search, title: 'Find & replace', onClick: openFind },
              { icon: MessageSquare, title: 'Add a note', onClick: openNotes },
              { icon: HelpCircle, title: 'Shortcuts', onClick: () => window.dispatchEvent(new Event('mc-open-shortcuts')) },
              { icon: SplitSquareHorizontal, title: 'Dual Dialogue', onClick: toggleDualDialogue },
              { icon: Users,      title: 'Character Bible', onClick: () => setShowCharBible(true) },
              { icon: Maximize,   title: 'Focus Mode', onClick: () => setFocusMode(true) },
              { icon: Settings,   title: 'Tools Panel', onClick: () => setShowRightSidebar(!showRightSidebar) },
              ...(tools.revisions ? [{ icon: Lock, title: 'Lock Revision', onClick: handleLockRevision }] : []),
            ].map(({ icon: Icon, title, onClick }) => (
              <button aria-label={title}
                key={title}
                onClick={onClick}
                title={title}
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: 34, height: 34,
                  background: 'transparent',
                  border: '1px solid transparent',
                  borderRadius: 8,
                  color: 'var(--fg-dim)',
                  cursor: 'pointer',
                  transition: 'background 0.2s, color 0.2s, border-color 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.06)'; e.currentTarget.style.color = 'var(--fg)'; e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.08)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--fg-dim)'; e.currentTarget.style.borderColor = 'transparent'; }}
              >
                <Icon size={14} />
              </button>
            ))}

            <ShareScriptButton script={currentScript} projectCreatorId={activeProject?.id === currentScript?.project_id ? activeProject?.creator_id : null} />

            <div style={{ position: 'relative' }}>
              <button
                onClick={(e) => {
                  // The menu is drawn on <body> under this button: inside the header it was
                  // clipped on a phone, where the header scrolls sideways.
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenuAt({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
                  setShowFormatMenu(!showFormatMenu);
                }}
                aria-expanded={showFormatMenu}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  padding: '8px 18px',
                  background: 'var(--accent)', color: 'var(--on-accent)',
                  borderRadius: 9999, fontWeight: 700, fontSize: 11,
                  fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                  border: 'none', cursor: 'pointer',
                  transition: 'box-shadow 0.25s, transform 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 6px 20px rgba(var(--accent-rgb), 0.3)'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.transform = ''; }}
              >
                <Download size={12} /> Export <ChevronDown size={11} />
              </button>

              {showFormatMenu && menuAt && createPortal(
                <div role="menu" aria-label="Export" style={{
                  position: 'fixed', top: menuAt.top, right: menuAt.right,
                  background: 'var(--surface)', backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(var(--ink-rgb), 0.09)',
                  borderRadius: 14, padding: 6, minWidth: 164, zIndex: 1000,
                  boxShadow: '0 16px 48px rgba(var(--scrim-rgb), 0.6)'
                }}>
                  {exportChoicesFor(currentScript?.format).map(fmt => (
                    <button key={fmt} onClick={() => handleExport(fmt)} style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      width: '100%', textAlign: 'left', padding: '9px 14px',
                      background: 'transparent', border: 'none', color: 'var(--fg-muted)',
                      fontSize: 11, cursor: 'pointer', borderRadius: 8,
                      textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)',
                      fontFamily: 'var(--mono)', fontWeight: 500,
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.05)'; e.currentTarget.style.color = 'var(--fg)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--fg-muted)'; }}>
                      {exportChoiceLabel(fmt)}
                    </button>
                  ))}
                  <div style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.08)', margin: '4px 6px' }} />
                  <button onClick={() => { handleNormalize(); setShowFormatMenu(false); }} style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
                    padding: '9px 14px', background: 'transparent', border: 'none',
                    color: 'var(--fg-muted)', fontSize: 11, cursor: 'pointer', borderRadius: 8,
                    textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', fontFamily: 'var(--mono)', fontWeight: 500,
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(var(--accent-rgb), 0.08)'; e.currentTarget.style.color = 'var(--fg)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--fg-muted)'; }}>
                    Normalize formatting
                  </button>
                </div>,
                document.body,
              )}
            </div>

            <button
              type="button"
              onClick={handleSave}
              aria-label={saving ? 'Saving…' : 'Save'}
              title="Save (⌘S)"
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: 36, height: 36,
                background: 'rgba(var(--ink-rgb), 0.05)',
                border: '1px solid rgba(var(--ink-rgb), 0.08)',
                borderRadius: 8, color: saving ? 'var(--fg-dim)' : 'var(--fg-muted)',
                cursor: 'pointer', transition: 'background 0.2s, color 0.2s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.09)'; e.currentTarget.style.color = 'var(--fg)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.05)'; e.currentTarget.style.color = 'var(--fg-muted)'; }}
            >
              {saving ? <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={14} />}
            </button>
          </div>
        </header>
  );
}
