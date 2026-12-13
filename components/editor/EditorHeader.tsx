'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, Save, Download, FileText, ChevronDown, Loader, Users,
  Settings, HelpCircle, Maximize, LayoutDashboard, Type, List,
  MessageSquare, SplitSquareHorizontal, Search, Lock, MoreHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { ShareScriptButton } from './ShareScriptButton';
import { saveScript } from '@/lib/scriptos/storage';
import { exportChoicesFor, exportChoiceLabel } from '@/lib/scriptos/export';
import { TabStrip } from '@/components/ui/TabStrip';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import type { EditorCtx } from './editorCtx';

export function EditorHeader({ ctx }: { ctx: EditorCtx }) {
  const { tools, openFind, openNotes, activeProject, activeView, currentScript, handleExport, handleLockRevision, handleNormalize, handleSave, revisionMode, saving, sessionWordsWritten, setActiveView, setCurrentScript, setFocusMode, setRevisionMode, setShowCharBible, setShowFormatMenu, setShowRightSidebar, setShowSidebar, showFormatMenu, showRightSidebar, showSidebar, toggleDualDialogue } = ctx;
  // Where the Export menu opens (set from the button when it's pressed).
  const [menuAt, setMenuAt] = useState<{ top: number; right: number } | null>(null);
  // The More menu: the tools used now and then, so the bar keeps the few used all the time.
  const [moreAt, setMoreAt] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (!moreAt) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreAt(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreAt]);
  const menuStyle = (top: number, right: number) => ({
    position: 'fixed' as const, top, right,
    background: 'var(--surface)', backdropFilter: 'blur(20px)',
    border: '1px solid rgba(var(--ink-rgb), 0.09)',
    borderRadius: 14, padding: 6, minWidth: 164, zIndex: 1000,
    boxShadow: '0 16px 48px rgba(var(--scrim-rgb), 0.6)',
  });
  // One menu row, for Export and More alike.
  const menuItem = (key: string, onClick: () => void, children: ReactNode) => (
    <button key={key} type="button" role="menuitem" onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 8,
      width: '100%', textAlign: 'left', padding: '9px 14px',
      background: 'transparent', border: 'none', color: 'var(--fg-muted)',
      fontSize: 'var(--text-xs)', cursor: 'pointer', borderRadius: 8, fontWeight: 500,
    }}
    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.05)'; e.currentTarget.style.color = 'var(--fg)'; }}
    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--fg-muted)'; }}>
      {children}
    </button>
  );
  const moreItems = [
    { icon: Users, title: 'Character bible', onClick: () => setShowCharBible(true) },
    { icon: SplitSquareHorizontal, title: 'Dual dialogue', onClick: toggleDualDialogue },
    { icon: Maximize, title: 'Focus mode', onClick: () => setFocusMode(true) },
    ...(tools.revisions ? [{ icon: Lock, title: 'Lock this revision', onClick: handleLockRevision }] : []),
    { icon: HelpCircle, title: 'Keyboard shortcuts', onClick: () => window.dispatchEvent(new Event('mc-open-shortcuts')) },
  ];
  return (
        <header className="mc-editor-header" style={{
          position: 'sticky', top: 0,
          background: 'var(--surface)',
          backdropFilter: 'blur(24px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.4)',
          borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)',
          paddingLeft: 'max(20px, var(--mc-safe-left))', paddingRight: 'max(20px, var(--mc-safe-right))',
          height: 58,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          zIndex: 100,
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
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
                  size={Math.max(12, Math.min(36, (currentScript?.title?.length ?? 0) + 1))}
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
                  }}
                  onFocus={(e) => e.target.style.background = 'rgba(var(--ink-rgb), 0.05)'}
                  onBlur={(e) => e.target.style.background = 'transparent'}
                />
              </div>

              {tools.revisions && (
                <span style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                <DiscSwitch compact hideState accent="var(--info)" label="Revision mode" title="Toggle revision mode"
                  on={revisionMode} onChange={setRevisionMode}
                  text={<span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: revisionMode ? 'var(--info)' : 'var(--fg-dim)' }}>{revisionMode ? 'Blue Revision' : 'Draft Mode'}</span>} />
                </span>
              )}
            </div>
          </div>

          {/* Navigation is the TabStrip language (Run B): underlined where you are, never pills. */}
          <TabStrip label="Editor view" value={activeView} onChange={setActiveView} options={[
            { value: 'preview', label: <><FileText size={13} aria-hidden /> Preview</> },
            { value: 'write', label: <><Type size={13} aria-hidden /> Write</> },
            { value: 'board', label: <><LayoutDashboard size={13} aria-hidden /> Board</> },
            { value: 'outline', label: <><List size={13} aria-hidden /> Outline</> },
          ]} />

          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>

            {sessionWordsWritten > 0 && (
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--ok)', padding: '4px 8px', background: 'rgba(var(--ok-rgb), 0.1)', borderRadius: 4 }}>
                +{sessionWordsWritten}w
              </span>
            )}

            {[
              { icon: Search, title: 'Find & replace', onClick: () => openFind() },
              { icon: MessageSquare, title: 'Add a note', onClick: () => openNotes() },
              { icon: Settings, title: showRightSidebar ? 'Hide the tools panel' : 'Show the tools panel', onClick: () => setShowRightSidebar(!showRightSidebar) },
              { icon: MoreHorizontal, title: 'More tools', more: true, onClick: (e: { currentTarget: HTMLElement }) => {
                const r = e.currentTarget.getBoundingClientRect();
                setMoreAt(moreAt ? null : { top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
              } },
            ].map(({ icon: Icon, title, onClick, more }) => (
              <button aria-label={title}
                type="button"
                key={title}
                onClick={onClick}
                title={title}
                {...(more ? { 'aria-haspopup': 'menu' as const, 'aria-expanded': !!moreAt } : {})}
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

            {moreAt && createPortal(
              <>
                <div aria-hidden onPointerDown={() => setMoreAt(null)} style={{ position: 'fixed', inset: 0, zIndex: 999 }} />
                <div role="menu" aria-label="More tools" style={menuStyle(moreAt.top, moreAt.right)}>
                  {moreItems.map(({ icon: Icon, title, onClick }) => menuItem(title, () => { setMoreAt(null); onClick(); }, <><Icon size={14} aria-hidden /> {title}</>))}
                </div>
              </>,
              document.body,
            )}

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
                <div role="menu" aria-label="Export" style={menuStyle(menuAt.top, menuAt.right)}>
                  {exportChoicesFor(currentScript?.format).map(fmt => menuItem(fmt, () => handleExport(fmt), exportChoiceLabel(fmt)))}
                  <div style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.08)', margin: '4px 6px' }} />
                  {menuItem('normalize', () => { handleNormalize(); setShowFormatMenu(false); }, 'Normalize formatting')}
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
