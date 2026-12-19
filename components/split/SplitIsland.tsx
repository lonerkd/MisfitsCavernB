'use client';

// The slim parent island on /split (owner doctrine, 2026-12-11: the island
// switches, workflows control — 3.69 slice 3). The panes are real pages with
// no chrome of their own, so the split page carries the switching verbs the
// island carries everywhere else, and nothing else: the Map (acts on the
// focused pane; Shift+Enter sends the place to the other pane), the project
// switcher (one verb, same as Caps+Tab), and Linked as the disc. Stack, swap
// and close stay in the split bar — they are the frame's own controls.

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Map as MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import s from './split-island.module.css';

export interface SplitIslandProject {
  id: string;
  title: string;
  accent_color?: string | null;
}

export function SplitIsland({ phone = false, linked, onLinked, projects, projectsLoading = false, activeProjectId, focusedLabel, mapOpen, onToggleMap, projectOpen, onProjectOpenChange, onPickProject }: {
  /** On a phone the island sits in flow above the thumb switcher, never over the pane. */
  phone?: boolean;
  linked: boolean;
  onLinked: (next: boolean) => void;
  projects: SplitIslandProject[];
  /** The list has not arrived: empty is not "no projects" yet. */
  projectsLoading?: boolean;
  activeProjectId: string | null;
  /** The focused pane's surface name — the Map and the project switch act on that pane. */
  focusedLabel: string;
  mapOpen: boolean;
  onToggleMap: () => void;
  projectOpen: boolean;
  onProjectOpenChange: (open: boolean) => void;
  onPickProject: (project: SplitIslandProject) => void;
}) {
  const active = projects.find((p) => p.id === activeProjectId) ?? null;
  const rootRef = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState(-1);
  // No explicit highlight yet: the open project is the highlighted row.
  const shownHighlight = highlight >= 0 ? highlight : Math.max(0, projects.findIndex((p) => p.id === activeProjectId));

  useEffect(() => {
    if (!projectOpen) return;
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) onProjectOpenChange(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [projectOpen, onProjectOpenChange]);

  const pick = (p: SplitIslandProject) => { onProjectOpenChange(false); onPickProject(p); };

  return (
    <div ref={rootRef} className={`${s.island} ${phone ? s.phone : ''} island-popover`} role="navigation" aria-label="Split island" data-split-island>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={s.verb}
        aria-expanded={mapOpen}
        aria-haspopup="dialog"
        aria-label={`Tool map for the focused pane (${focusedLabel})`}
        title="Tool map · Caps Lock, then 0 — Enter goes in the focused pane, Shift+Enter in the other"
        onClick={onToggleMap}
      >
        <MapIcon className={s.icon} aria-hidden /> Map
      </Button>
      <span className={s.rule} aria-hidden />
      <div className={s.projectWrap}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={s.verb}
          aria-expanded={projectOpen}
          aria-haspopup="listbox"
          aria-label={active ? `Switch project — ${active.title} is open` : 'Switch project'}
          title="Switch project · Caps Lock, then P"
          onClick={() => onProjectOpenChange(!projectOpen)}
          onKeyDown={(e) => {
            if (!projectOpen || projects.length === 0) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); setHighlight((shownHighlight + 1) % projects.length); }
            else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); setHighlight((shownHighlight - 1 + projects.length) % projects.length); }
            else if (e.key === 'Enter') { e.preventDefault(); pick(projects[shownHighlight]); }
            else if (e.key === 'Escape') { e.preventDefault(); onProjectOpenChange(false); }
          }}
        >
          <span className={s.dot} style={{ background: active?.accent_color || 'var(--accent)' }} aria-hidden />
          <span className={s.projectTitle}>{active?.title ?? 'Project'}</span>
          <ChevronDown className={s.iconSmall} aria-hidden />
        </Button>
        {projectOpen && (
          <div className={`${s.menu} island-popover`} role="listbox" aria-label="Projects">
            {projects.length === 0 && <p className={s.empty} role={projectsLoading ? 'status' : undefined}>{projectsLoading ? 'Loading projects…' : 'No projects yet'}</p>}
            {projects.map((p, i) => (
              <Button
                key={p.id}
                type="button"
                variant="ghost"
                size="sm"
                role="option"
                aria-selected={p.id === activeProjectId}
                data-highlight={i === shownHighlight || undefined}
                className={`${s.menuItem} ${p.id === activeProjectId ? s.menuItemOn : ''}`}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => pick(p)}
              >
                <span className={s.dot} style={{ background: p.accent_color || 'var(--accent)' }} aria-hidden />
                {p.title}
              </Button>
            ))}
          </div>
        )}
      </div>
      <span className={s.rule} aria-hidden />
      <span className={s.linked} title="Linked panes follow each other: the script's scene shows in the Studio, and the Studio can send the script to a scene">
        Linked
        <DiscSwitch on={linked} onChange={onLinked} label="Linked" />
      </span>
    </div>
  );
}
