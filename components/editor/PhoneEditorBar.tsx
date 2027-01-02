'use client';

import Link from 'next/link';
import { followBack, useBackPlan } from '@/lib/island/useBackPlan';
import { islandRoute } from '@/lib/island/routes';
import { ArrowLeft, ChevronDown, Layers, MoreHorizontal, PanelRight } from 'lucide-react';
import type { EditorCtx } from './editorCtx';
import { Button } from '@/components/ui/Button';

export const VIEW_LABELS: Record<EditorCtx['activeView'], string> = { preview: 'Preview', write: 'Write', board: 'Board', outline: 'Outline' } // Preview first (owner, Dec 11 2026); key order is the phone view-sheet order;

const tap = { minWidth: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, background: 'transparent', border: 'none', color: 'var(--fg)', cursor: 'pointer', borderRadius: 14, padding: '0 8px', fontSize: 14 } as const;

/**
 * The editor's top bar on a phone: back, the identity block (PROJECT › SCRIPT, name once; tap for project, script and scenes), the view, the tools and a "more"
 * sheet. Nothing scrolls sideways and nothing is hidden: every action the desk bar has is one of these four doors. Held
 * sideways while typing it shrinks to a slim strip so the page keeps the screen.
 */
export function PhoneEditorBar({ ctx, slim, onScripts, onViews, onTools, onMore }: { ctx: EditorCtx; slim: boolean; onScripts: () => void; onViews: () => void; onTools: () => void; onMore: () => void }) {
  const back = useBackPlan('/editor');
  const { currentScript, activeView, saving, projects = [] } = ctx;
  const scriptProject = currentScript?.project_id
    ? projects.find((p: { id: string; title: string }) => p.id === currentScript.project_id)
    : null;
  const scriptName = currentScript?.title || 'Untitled';
  const equalNames = !!scriptProject && scriptProject.title.trim().toLowerCase() === scriptName.trim().toLowerCase();
  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 100, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 2,
      height: slim ? 40 : 52, boxSizing: 'content-box', /* the page already sits below the status bar (body padding) */
      paddingLeft: 'max(4px, var(--mc-safe-left))', paddingRight: 'max(4px, var(--mc-safe-right))',
      background: 'var(--surface)', borderBottom: '1px solid var(--hairline)',
    }}>
      <Link href="/projects" prefetch={false} aria-label={back.kind === 'history' ? `Back to ${islandRoute(back.path).title}` : 'Back to projects'} onClick={(e) => followBack(e, back)} style={{ ...tap, color: 'var(--fg-muted)' }}><ArrowLeft size={20} /></Link>
      <Button variant="bare" type="button" onClick={onScripts} aria-label={`${scriptProject ? 'Project' : 'No project'} › Script: ${equalNames || !scriptProject ? scriptName : `${scriptProject.title} › ${scriptName}`}. Opens project, script and scenes`} style={{ ...tap, flex: 1, minWidth: 0, justifyContent: 'flex-start', textAlign: 'left' }}>
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.15 }}>
          {!slim && (
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {scriptProject ? '● PROJECT › ▤ SCRIPT' : '○ NO PROJECT › ▤ SCRIPT'}
            </span>
          )}
          {/* A space between the two lines, so their words read apart (they sit flush in the column otherwise). */}
          {!slim && ' '}
          <span style={{ fontWeight: 600, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {equalNames || !scriptProject ? scriptName : `${scriptProject.title} › ${scriptName}`}
          </span>
        </span>
      </Button>
      {/* Beside the title button, not inside it: the button's visible text stays what its accessible name says (WCAG 2.5.3). */}
      {saving && <span aria-live="polite" style={{ fontSize: 11, color: 'var(--fg-muted)', fontWeight: 400, flexShrink: 0 }}>Saving…</span>}
      <Button variant="bare" type="button" onClick={onViews} aria-label={`View: ${VIEW_LABELS[activeView]}. Change view`} style={tap}><Layers size={16} /><span>{VIEW_LABELS[activeView]}</span><ChevronDown size={14} /></Button>
      <Button variant="bare" type="button" onClick={onTools} aria-label="Tools: breakdown, notes, references, history" style={tap}><PanelRight size={20} /></Button>
      <Button variant="bare" type="button" onClick={onMore} aria-label="More: save, export, share, find" style={tap}><MoreHorizontal size={20} /></Button>
    </header>
  );
}
