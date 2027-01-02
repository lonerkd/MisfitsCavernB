'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, Download, FileText, ChevronDown, Loader, Users, List, PanelRight,
  MessageSquare, Search, Pencil, Check, MoreHorizontal, Type, LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';
import { followBack, useBackPlan } from '@/lib/island/useBackPlan';
import { islandRoute } from '@/lib/island/routes';
import { ShareScriptButton } from './ShareScriptButton';
import { saveScript, listScriptChoices, type ScriptChoice } from '@/lib/scriptos/storage';
import { DocSyncTag } from '@/components/editor/SyncStatusChip';
import { exportChoicesFor, exportChoiceLabel } from '@/lib/scriptos/export';
import { TabStrip } from '@/components/ui/TabStrip';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { Button } from '@/components/ui/Button';
import type { EditorCtx } from './editorCtx';

/**
 * The editor top bar (Dec 12 redesign). Left: the identity block — PROJECT
 * and SCRIPT are labelled, differentiated pickers, the name printed once
 * even when project and script share it ("The Pier / The Pier" was
 * two unlabelled copies of one name). Centre: view tabs. Right: labelled
 * pills (Find · Notes · Characters · Tools), Share/Export, a More overflow
 * for the rare verbs, and the saved state in words. No bare mystery icons,
 * no sideways scroll: labels yield by breakpoint, identity last.
 */
export function EditorHeader({ ctx }: { ctx: EditorCtx }) {
  const back = useBackPlan('/editor');
  const {
    tools, openFind, openNotes, activeProject, projects = [], projectsLoading = false, scriptChoices = [], notesCount = 0,
    activeView, currentScript, handleExport, handleLockRevision, handleNormalize, handleSave,
    revisionMode, saving, syncPending = false, sessionWordsWritten, setActiveView, setCurrentScript,
    setFocusMode, setRevisionMode, setShowCharBible, setShowFormatMenu, setShowRightSidebar,
    setShowSidebar, showRightSidebar, showSidebar, toggleDualDialogue,
    onOpenScript, onSwitchProject, onCreateScript, onImportScript, onTitlePage, templateChoices = [],
  } = ctx;

  const [menu, setMenu] = useState<null | 'project' | 'script' | 'more' | 'export'>(null);
  const [menuAt, setMenuAt] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const renameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // What each project would open, loaded when the project picker opens so the
  // consequence is printed on the row before the click.
  const [projectScripts, setProjectScripts] = useState<Record<string, ScriptChoice[] | 'loading'>>({});

  const scriptProjectId = currentScript?.project_id ?? null;
  // The PROJECT segment is the script's real project, never the session's
  // active project when they diverge (the old pill lied in that case).
  const scriptProject = scriptProjectId
    ? (projects.find((p: { id: string }) => p.id === scriptProjectId) ?? (activeProject?.id === scriptProjectId ? activeProject : null))
    : null;
  const projectName = scriptProject?.title ?? (scriptProjectId ? 'Project' : null);
  const scriptName = currentScript?.title || 'Untitled Script';
  const equalNames = !!projectName && projectName.trim().toLowerCase() === scriptName.trim().toLowerCase();
  const accent = scriptProject?.accent_color || 'var(--accent)';

  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);

  // Shift+Tab on the Caps layer opens the script picker (Tab is the project).
  useEffect(() => {
    const open = () => { setMenuAt({ top: 64, left: 12 }); setMenu('script'); };
    window.addEventListener('mc-open-script-picker', open);
    return () => window.removeEventListener('mc-open-script-picker', open);
  }, []);

  const openMenu = (which: NonNullable<typeof menu>) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenuAt(which === 'project' || which === 'script'
      ? { top: r.bottom + 8, left: Math.max(8, r.left) }
      : { top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
    setMenu(menu === which ? null : which);
    if (which === 'export') setShowFormatMenu(menu !== 'export');
    if (which === 'project' && menu !== 'project') {
      for (const p of projects as { id: string }[]) {
        if (projectScripts[p.id]) continue;
        setProjectScripts((m) => ({ ...m, [p.id]: 'loading' }));
        listScriptChoices(p.id)
          .then((choices) => setProjectScripts((m) => ({ ...m, [p.id]: choices })))
          .catch(() => setProjectScripts((m) => ({ ...m, [p.id]: [] })));
      }
    }
  };

  const commitRename = (title: string) => {
    if (!currentScript) return;
    const updated = { ...currentScript, title };
    setCurrentScript(updated);
    if (renameTimer.current) clearTimeout(renameTimer.current);
    renameTimer.current = setTimeout(() => { void saveScript(updated); }, 600);
  };

  const pill = (pressed?: boolean): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 34, padding: '0 12px',
    borderRadius: 9999, border: '1px solid var(--line)', cursor: 'pointer', fontSize: 12, fontWeight: 600,
    background: pressed ? 'var(--accent-dim)' : 'transparent', color: pressed ? 'var(--fg)' : 'var(--fg-muted)',
    whiteSpace: 'nowrap',
  });
  const menuShell: React.CSSProperties = {
    position: 'fixed', top: menuAt?.top, left: menuAt?.left, right: menuAt?.right,
    background: 'var(--surface)', backdropFilter: 'var(--blur-md)', WebkitBackdropFilter: 'var(--blur-md)',
    border: '1px solid rgba(var(--ink-rgb), 0.09)', borderRadius: 14, padding: 6,
    minWidth: 280, maxWidth: 'min(380px, 92vw)', maxHeight: '70dvh', overflowY: 'auto', zIndex: 1000,
    boxShadow: '0 16px 40px rgba(var(--scrim-rgb), 0.55)',
  };
  const row: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
    padding: '8px 10px', background: 'transparent', border: 'none', color: 'var(--fg)',
    fontSize: 13, cursor: 'pointer', borderRadius: 8, height: 'auto', minHeight: 40,
    justifyContent: 'flex-start',
  };
  const menuHead: React.CSSProperties = {
    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
    textTransform: 'var(--caps)', color: 'var(--fg-dim)', padding: '8px 10px 6px',
  };
  const chip = (kind: 'project' | 'script'): React.CSSProperties => ({
    display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 22, padding: '2px 8px',
    borderRadius: 9999, cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11,
    letterSpacing: 'var(--caps-track)', fontWeight: 700, whiteSpace: 'nowrap',
    border: kind === 'project' && scriptProjectId ? `1px solid ${accent}` : '1px dashed var(--line)',
    background: kind === 'project' && scriptProjectId ? 'var(--accent-dim)' : 'transparent',
    color: kind === 'project' && scriptProjectId ? 'var(--fg)' : 'var(--fg-muted)',
  });

  return (
    <header className="mc-editor-header" style={{
      position: 'sticky', top: 0, background: 'var(--surface)',
      backdropFilter: 'var(--blur-lg)', WebkitBackdropFilter: 'var(--blur-lg)',
      borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)',
      paddingLeft: 'max(16px, var(--mc-safe-left))', paddingRight: 'max(16px, var(--mc-safe-right))',
      minHeight: 58, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      gap: 12, zIndex: 100, flexShrink: 0, overflow: 'hidden',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <Link href="/" prefetch={false} aria-label={back.kind === 'history' ? `Back to ${islandRoute(back.path).title}` : 'Back to home'} onClick={(e) => followBack(e, back)} style={{ color: 'var(--fg-muted)', flexShrink: 0, display: 'inline-flex' }}>
          <ArrowLeft size={16} />
        </Link>
        <Button variant="ghost" size="sm" onClick={() => setShowSidebar(!showSidebar)}
          aria-label={showSidebar ? 'Hide scenes panel' : 'Show scenes panel'} aria-pressed={showSidebar}
          style={pill(showSidebar)}>
          <List size={14} aria-hidden /> <span className="mc-pill-label">Scenes</span>
        </Button>

        {/* Identity: two labelled levels, one printed name. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, maxWidth: 380 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Button variant="bare" type="button" style={chip('project')} onClick={openMenu('project')}
              aria-haspopup="menu" aria-expanded={menu === 'project'}
              aria-label={scriptProjectId ? `Project: ${projectName}. Switch project` : 'No project. Switch or attach a project'}>
              <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: scriptProjectId ? accent : 'transparent', border: scriptProjectId ? 'none' : '1px solid var(--fg-dim)', flexShrink: 0 }} />
              {scriptProjectId ? 'PROJECT' : 'NO PROJECT'} <ChevronDown size={12} aria-hidden />
            </Button>
            <span aria-hidden style={{ color: 'var(--fg-dim)', fontSize: 11 }}>›</span>
            <Button variant="bare" type="button" style={chip('script')} onClick={openMenu('script')}
              aria-haspopup="menu" aria-expanded={menu === 'script'}
              aria-label={`Script: ${scriptName}. Switch script`}>
              <FileText size={12} aria-hidden /> SCRIPT <ChevronDown size={12} aria-hidden />
            </Button>
            <span aria-live="polite" style={{ fontSize: 11, color: 'var(--fg-dim)', whiteSpace: 'nowrap' }} className="mc-pill-label">
              {saving ? 'Saving…' : syncPending ? 'On this device — will sync' : 'Saved'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            {renaming !== null ? (
              <input
                aria-label="Script title" autoFocus value={renaming}
                onChange={(e) => { setRenaming(e.target.value); commitRename(e.target.value); }}
                onBlur={() => setRenaming(null)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setRenaming(null); }}
                style={{ background: 'rgba(var(--ink-rgb), 0.05)', border: 'none', color: 'var(--fg-strong)', fontSize: 15, fontWeight: 700, outline: 'none', padding: '2px 6px', borderRadius: 4, minWidth: 120, maxWidth: 300 }}
              />
            ) : (
              <>
                <span title={equalNames ? `${projectName} — project and script share this name` : `${projectName ?? 'No project'} › ${scriptName}`}
                  style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg-strong)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {equalNames || !projectName ? scriptName : (
                    <><span style={{ color: 'var(--fg-muted)', fontWeight: 500 }}>{projectName} › </span>{scriptName}</>
                  )}
                </span>
                <Button type="button" aria-label={`Rename script ${scriptName}`} title="Rename script"
                  onClick={() => setRenaming(scriptName)}
                  variant="ghost" size="sm" style={{ display: 'inline-flex', flexShrink: 0 }}>
                  <Pencil size={14} aria-hidden />
                </Button>
              </>
            )}
            {tools.revisions && (
              <DiscSwitch compact hideState accent="var(--info)" label="Revision mode" title="Toggle revision mode"
                on={revisionMode} onChange={setRevisionMode}
                text={<span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: revisionMode ? 'var(--info)' : 'var(--fg-dim)' }}>{revisionMode ? 'Blue Revision' : 'Draft Mode'}</span>} />
            )}
          </div>
        </div>
      </div>

      <TabStrip label="Editor view" value={activeView} onChange={setActiveView} options={[
        { value: 'preview', label: <><FileText size={14} aria-hidden /> Preview</> },
        { value: 'write', label: <><Type size={14} aria-hidden /> Write</> },
        { value: 'board', label: <><LayoutDashboard size={14} aria-hidden /> Board</> },
        { value: 'outline', label: <><List size={14} aria-hidden /> Outline</> },
      ]} />

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
        {sessionWordsWritten > 0 && (
          <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--ok)', padding: '4px 8px', background: 'rgba(var(--ok-rgb), 0.1)', borderRadius: 4 }}>
            +{sessionWordsWritten}w
          </span>
        )}
        <Button variant="ghost" size="sm" style={pill()} onClick={openFind} aria-label="Find and replace">
          <Search size={14} aria-hidden /> <span className="mc-pill-label">Find</span>
        </Button>
        <Button variant="ghost" size="sm" style={pill()} onClick={openNotes} aria-label={`Notes${notesCount ? `, ${notesCount}` : ''}`}>
          <MessageSquare size={14} aria-hidden /> <span className="mc-pill-label">Notes{notesCount ? ` (${notesCount})` : ''}</span>
        </Button>
        <Button variant="ghost" size="sm" style={pill()} onClick={() => setShowCharBible(true)} aria-label="Characters">
          <Users size={14} aria-hidden /> <span className="mc-pill-label mc-pill-wide">Characters</span>
        </Button>
        <Button variant="ghost" size="sm" style={pill(showRightSidebar)} onClick={() => setShowRightSidebar(!showRightSidebar)}
          aria-label={showRightSidebar ? 'Hide tools panel' : 'Show tools panel'} aria-pressed={showRightSidebar}>
          <PanelRight size={14} aria-hidden /> <span className="mc-pill-label">Tools</span>
        </Button>

        <ShareScriptButton script={currentScript} projectCreatorId={activeProject?.id === currentScript?.project_id ? activeProject?.creator_id : null} />

        <Button size="sm" onClick={openMenu('export')} aria-expanded={menu === 'export'} aria-haspopup="menu"
          style={{ borderRadius: 9999, fontWeight: 700 }}>
          <Download size={14} aria-hidden /> Export <ChevronDown size={12} aria-hidden />
        </Button>

        <Button variant="ghost" size="sm" style={pill()} onClick={openMenu('more')}
          aria-label="More editor actions" aria-haspopup="menu" aria-expanded={menu === 'more'}>
          <MoreHorizontal size={14} aria-hidden /> <span className="mc-pill-label mc-pill-wide">More</span>
        </Button>

        <Button variant="ghost" size="sm" style={pill()} onClick={handleSave}
          aria-label={saving ? 'Saving…' : `${syncPending ? 'On this device' : 'Saved'}. Save now`} title="Save now (⌘S)">
          {saving ? <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} aria-hidden /> : null}
          <span className="mc-pill-label">{saving ? 'Saving…' : syncPending ? 'On this device' : 'Saved'}</span>
        </Button>
      </div>

      {menu && menuAt && createPortal(
        <>
          <div aria-hidden onClick={() => { setMenu(null); setShowFormatMenu(false); }} style={{ position: 'fixed', inset: 0, zIndex: 999 }} />
          <div role="menu" aria-label={menu === 'project' ? 'Switch project' : menu === 'script' ? 'Switch script' : menu === 'export' ? 'Export' : 'More editor actions'} style={menuShell}>
            {menu === 'project' && (
              <>
                <div style={menuHead}>Switch project — opens that project&rsquo;s script</div>
                {projects.length === 0 && <div style={{ padding: '8px 10px', fontSize: 13, color: 'var(--fg-muted)' }} role={projectsLoading ? 'status' : undefined}>{projectsLoading ? 'Loading projects…' : 'No projects yet.'}</div>}
                {projects.map((p) => {
                  const choices = projectScripts[p.id];
                  const willOpen = Array.isArray(choices) ? choices[0] : null;
                  const current = p.id === scriptProjectId;
                  return (
                    <Button key={p.id} variant="ghost" size="sm" role="menuitem" style={row}
                      aria-current={current ? 'true' : undefined}
                      onClick={() => { setMenu(null); if (!current) onSwitchProject?.(p); }}>
                      <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: p.accent_color || 'var(--accent)', flexShrink: 0 }} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: current ? 700 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</span>
                        <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-dim)' }}>
                          {choices === 'loading' || choices === undefined
                            ? 'Opens its latest script'
                            : willOpen
                              ? `→ ${willOpen.title || 'Untitled Script'}${willOpen.updatedAt ? ` · edited ${new Date(willOpen.updatedAt).toLocaleDateString()}` : ''}`
                              : 'No script yet — switching creates one'}
                        </span>
                      </span>
                      {current && <Check size={14} aria-hidden />}
                    </Button>
                  );
                })}
                <div style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.08)', margin: '4px 6px' }} />
                {scriptProjectId && (
                  <Link href={`/projects/${scriptProjectId}`} role="menuitem" style={{ ...row, textDecoration: 'none' }} onClick={() => setMenu(null)}>
                    Open project hub ↗
                  </Link>
                )}
                <Link href="/projects" role="menuitem" style={{ ...row, textDecoration: 'none' }} onClick={() => setMenu(null)}>
                  All projects
                </Link>
              </>
            )}

            {menu === 'script' && (
              <>
                <div style={menuHead}>Scripts in {projectName ?? 'this workspace'}</div>
                {scriptChoices.length === 0 && <div style={{ padding: '8px 10px', fontSize: 13, color: 'var(--fg-muted)' }}>Only this script.</div>}
                {scriptChoices.map((c: ScriptChoice) => {
                  const current = c.id === currentScript?.id;
                  return (
                    <Button key={c.id} variant="ghost" size="sm" role="menuitem" style={row} disabled={current}
                      aria-current={current ? 'true' : undefined}
                      onClick={() => { setMenu(null); onOpenScript?.(c.id); }}>
                      <FileText size={14} aria-hidden />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: current ? 700 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title || 'Untitled Script'}</span>
                        <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-dim)' }}>
                          {[c.format, c.updatedAt ? `edited ${new Date(c.updatedAt).toLocaleDateString()}` : ''].filter(Boolean).join(' · ')}
                        </span>
                        <DocSyncTag id={c.id} />
                      </span>
                      {current && <Check size={14} aria-hidden />}
                    </Button>
                  );
                })}
                <div style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.08)', margin: '4px 6px' }} />
                <Button variant="ghost" size="sm" role="menuitem" style={row} onClick={() => { setMenu(null); onCreateScript?.('Untitled Script'); }}>
                  New script
                </Button>
                {templateChoices.map((t) => (
                  <Button key={t.key} variant="ghost" size="sm" role="menuitem" style={row}
                    onClick={() => { setMenu(null); onCreateScript?.(t.label, t.content); }}>
                    <FileText size={14} aria-hidden />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block' }}>From template: {t.label}</span>
                      <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-dim)' }}>{t.description}</span>
                    </span>
                  </Button>
                ))}
                <Button variant="ghost" size="sm" role="menuitem" style={row} onClick={() => { setMenu(null); onImportScript?.(); }}>
                  Import… <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>.fountain .txt .fdx .pdf .highland .celtx</span>
                </Button>
                <Button variant="ghost" size="sm" role="menuitem" style={row} onClick={() => { setMenu(null); setRenaming(scriptName); }}>
                  <Pencil size={14} aria-hidden /> Rename script…
                </Button>
                <Button variant="ghost" size="sm" role="menuitem" style={row} onClick={() => { setMenu(null); onTitlePage?.(); }}>
                  Title page…
                </Button>
              </>
            )}

            {menu === 'more' && (
              <>
                <div style={menuHead}>More</div>
                {[
                  { label: 'Find and replace', run: openFind },
                  { label: `Notes${notesCount ? ` (${notesCount})` : ''}`, run: openNotes },
                  { label: 'Characters', run: () => setShowCharBible(true) },
                  { label: 'Dual dialogue (cursor on a character cue)', run: toggleDualDialogue },
                  { label: 'Focus mode', run: () => setFocusMode(true) },
                  ...(tools.revisions ? [{ label: 'Lock revision…', run: handleLockRevision }] : []),
                  { label: 'Title page…', run: () => onTitlePage?.() },
                  { label: 'Keyboard shortcuts', run: () => window.dispatchEvent(new Event('mc-open-shortcuts')) },
                ].map(({ label, run }) => (
                  <Button key={label} variant="ghost" size="sm" role="menuitem" style={row}
                    onClick={() => { setMenu(null); run(); }}>
                    {label}
                  </Button>
                ))}
              </>
            )}

            {menu === 'export' && (
              <>
                {exportChoicesFor(currentScript?.format).map((fmt) => (
                  <Button key={fmt} variant="ghost" size="sm" role="menuitem" style={row}
                    onClick={() => { setMenu(null); setShowFormatMenu(false); handleExport(fmt); }}>
                    {exportChoiceLabel(fmt)}
                  </Button>
                ))}
                <div style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.08)', margin: '4px 6px' }} />
                <Button variant="ghost" size="sm" role="menuitem" style={row}
                  onClick={() => { setMenu(null); setShowFormatMenu(false); handleNormalize(); }}>
                  Normalize formatting
                </Button>
              </>
            )}
          </div>
        </>,
        document.body,
      )}
    </header>
  );
}

