'use client';

// The phone identity sheet (SCRIPTOS-LEFT-PANEL-TOPBAR addendum, phone
// form): tapping the two-line title opens ONE sheet with three labelled
// sections in hierarchy order — PROJECT (switch rows with the script
// that will open printed on the row), SCRIPT IN {PROJECT} (rows +
// New/Template/Import/Title page), then SCENES (the scene list) below a
// divider. It replaces the conflated "Scenes" sheet, where switching
// project or script was impossible on a phone. Picking a project or
// script closes the sheet (the switch verbs flush first, Dec 12 gate);
// picking a scene closes and jumps (the left nav's own behaviour).
// Whole-row targets ≥48px; save state rides the sheet head, next to the
// pickers, because it is the state that matters at the moment of
// switching.

import { usePersistedOpen } from '@/lib/hooks/usePersistedOpen';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, FileText } from 'lucide-react';
import { listScriptChoices, type ScriptChoice } from '@/lib/scriptos/storage';
import { DocSyncTag } from '@/components/editor/SyncStatusChip';
import type { EditorCtx } from './editorCtx';
import { Button } from '@/components/ui/Button';

const head: React.CSSProperties = {
  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
  textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '16px 4px 6px',
};
const sectionToggle: React.CSSProperties = { font: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', color: 'inherit', padding: 0, minHeight: 32, height: 'auto', justifyContent: 'flex-start' };
const row: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
  height: 'auto', minHeight: 48, padding: '8px 12px', background: 'transparent', border: 'none',
  color: 'var(--fg)', fontSize: 15, cursor: 'pointer', borderRadius: 14,
  font: 'inherit',
};
const sub: React.CSSProperties = { display: 'block', fontSize: 12, color: 'var(--fg-dim)', marginTop: 2 };
const ellipsis: React.CSSProperties = { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

export function PhoneIdentitySheet({ ctx, scenes, onClose }: {
  ctx: EditorCtx;
  /** The scene list (EditorLeftNav), rendered as the SCENES section. */
  scenes: React.ReactNode;
  onClose: () => void;
}) {
  const {
    currentScript, projects = [], projectsLoading = false, scriptChoices = [],
    saving, syncPending = false, onOpenScript, onSwitchProject, onCreateScript,
    onImportScript, onTitlePage, templateChoices = [],
  } = ctx;
  const [projectOpen, toggleProject] = usePersistedOpen('mc_identity_project_open');
  const [scriptOpen, toggleScript] = usePersistedOpen('mc_identity_script_open');
  const scriptProjectId = currentScript?.project_id ?? null;
  const scriptProject = scriptProjectId
    ? projects.find((p) => p.id === scriptProjectId) ?? null
    : null;
  const projectName = scriptProject?.title ?? (scriptProjectId ? 'Project' : null);

  // What each project would open, so the consequence is printed on the
  // row before the tap (same read as the desk project picker).
  const [projectScripts, setProjectScripts] = useState<Record<string, ScriptChoice[] | 'loading'>>({});
  useEffect(() => {
    let alive = true;
    for (const p of projects) {
      listScriptChoices(p.id)
        .then((choices) => { if (alive) setProjectScripts((m) => ({ ...m, [p.id]: choices })); })
        .catch(() => { if (alive) setProjectScripts((m) => ({ ...m, [p.id]: [] })); });
    }
    return () => { alive = false; };
    // The project list identity changes on refresh; re-reading choices is cheap and keeps rows honest.
  }, [projects]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', flexShrink: 1, minHeight: 0, maxHeight: '58%' }}>
        <p aria-live="polite" style={{ ...head, marginTop: 4 }}>
          {saving ? 'Saving…' : syncPending ? 'On this device — will sync' : 'Saved'}
        </p>

        <h3 style={head}>
          <Button variant="ghost" size="sm" aria-expanded={projectOpen} onClick={toggleProject} style={sectionToggle}>
            <span aria-hidden>{projectOpen ? '▾ ' : '▸ '}</span>{scriptProjectId ? 'Project' : 'No project — switch to one'}
          </Button>
        </h3>
        <div role="group" aria-label="Switch project" hidden={!projectOpen}>
          {projects.length === 0 && (
            <p role={projectsLoading ? 'status' : undefined} style={{ fontSize: 14, color: 'var(--fg-muted)', padding: '8px 12px', margin: 0 }}>
              {projectsLoading ? 'Loading projects…' : 'No projects yet.'}
            </p>
          )}
          {projects.map((p) => {
            const choices = projectScripts[p.id];
            const willOpen = Array.isArray(choices) ? choices[0] : null;
            const current = p.id === scriptProjectId;
            return (
              <Button key={p.id} variant="ghost" size="sm" style={row} aria-current={current ? 'true' : undefined}
                onClick={() => { onClose(); if (!current) onSwitchProject?.(p); }}>
                <span aria-hidden style={{ width: 10, height: 10, borderRadius: '50%', background: p.accent_color || 'var(--accent)', flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ ...ellipsis, fontWeight: current ? 700 : 500 }}>{p.title}</span>
                  <span style={sub}>
                    {choices === 'loading' || choices === undefined
                      ? 'Opens its latest script'
                      : willOpen
                        ? `→ ${willOpen.title || 'Untitled Script'}${willOpen.updatedAt ? ` · edited ${new Date(willOpen.updatedAt).toLocaleDateString()}` : ''}`
                        : 'No script yet — switching creates one'}
                  </span>
                </span>
                {current && <Check size={16} aria-hidden />}
              </Button>
            );
          })}
          {scriptProjectId && (
            <Link href={`/projects/${scriptProjectId}`} style={{ ...row, textDecoration: 'none' }} onClick={onClose}>
              Open project hub ↗
            </Link>
          )}
          <Link href="/projects" style={{ ...row, textDecoration: 'none' }} onClick={onClose}>
            All projects
          </Link>
        </div>

        <h3 style={head}>
          <Button variant="ghost" size="sm" aria-expanded={scriptOpen} onClick={toggleScript} style={sectionToggle}>
            <span aria-hidden>{scriptOpen ? '▾ ' : '▸ '}</span>Script in {projectName ?? 'this workspace'}
          </Button>
        </h3>
        <div role="group" aria-label="Switch script" hidden={!scriptOpen}>
          {scriptChoices.length === 0 && (
            <p style={{ fontSize: 14, color: 'var(--fg-muted)', padding: '8px 12px', margin: 0 }}>Only this script.</p>
          )}
          {scriptChoices.map((c) => {
            const current = c.id === currentScript?.id;
            return (
              <Button key={c.id} variant="ghost" size="sm" style={row} disabled={current}
                aria-current={current ? 'true' : undefined}
                onClick={() => { onClose(); onOpenScript?.(c.id); }}>
                <FileText size={16} aria-hidden style={{ flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ ...ellipsis, fontWeight: current ? 700 : 500 }}>{c.title || 'Untitled Script'}</span>
                  <span style={sub}>
                    {[c.format, c.updatedAt ? `edited ${new Date(c.updatedAt).toLocaleDateString()}` : ''].filter(Boolean).join(' · ')}
                  </span>
                  <DocSyncTag id={c.id} />
                </span>
                {current && <Check size={16} aria-hidden />}
              </Button>
            );
          })}
          <Button variant="ghost" size="sm" style={row} onClick={() => { onClose(); onCreateScript?.('Untitled Script'); }}>
            New script
          </Button>
          {templateChoices.map((t) => (
            <Button key={t.key} variant="ghost" size="sm" style={row}
              onClick={() => { onClose(); onCreateScript?.(t.label, t.content); }}>
              <FileText size={16} aria-hidden style={{ flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={ellipsis}>From template: {t.label}</span>
                <span style={sub}>{t.description}</span>
              </span>
            </Button>
          ))}
          <Button variant="ghost" size="sm" style={row} onClick={() => { onClose(); onImportScript?.(); }}>
            Import… <span style={{ fontSize: 12, color: 'var(--fg-dim)' }}>.fountain .txt .fdx .pdf .highland .celtx</span>
          </Button>
          <Button variant="ghost" size="sm" style={row} onClick={() => { onClose(); onTitlePage?.(); }}>
            Title page…
          </Button>
        </div>
      </div>

      <div aria-hidden style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.1)', margin: '12px 4px 0', flexShrink: 0 }} />
      <h3 style={{ ...head, flexShrink: 0 }}>Scenes</h3>
      <div style={{ flex: 1, minHeight: 200, display: 'flex', flexDirection: 'column' }}>
        {scenes}
      </div>
    </div>
  );
}
