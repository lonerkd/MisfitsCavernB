'use client';

// "What this project tracks": the owner switches off a milestone or a need the project does not use (Project OS slice 2).
// Off means off for this project only: it leaves the path, the counts and what the island says is missing. Saved by the caller.

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useProjectProgress } from '@/lib/hooks/useProjectProgress';
import { MILESTONES, inPack } from '@/lib/os/progress';
import { PHASES } from '@/lib/os/phases';
import { addedNeedRules } from '@/lib/os/rules/live';
import { NEED_RULES } from '@/lib/os/rules/needs';
import { NEED_TITLES, setPathSkip, type ProjectPath } from '@/lib/os/project-path';

const HEAD: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', margin: '10px 0 6px' };

export function PathPicker({ projectId, path, onChange, accent }: { projectId: string; path: ProjectPath; onChange: (next: ProjectPath) => void; accent: string }) {
  const { signals } = useProjectProgress(projectId);
  const [open, setOpen] = useState(false);
  if (!signals) return null;
  // The format's own skips are not the project's to switch back on; signals.format already carries both.
  const formatSkips = new Set((signals.format?.skip_milestones ?? []).filter((id) => !path.skip_milestones.includes(id)));
  const milestones = MILESTONES.filter((m) => inPack(m, signals) && !formatSkips.has(m.id));
  const needs = [
    ...NEED_RULES.map((r) => ({ id: r.reader as string, title: NEED_TITLES[r.reader] })),
    ...addedNeedRules().map((r) => ({ id: r.id, title: r.label })),
  ];
  const off = path.skip_milestones.length + path.skip_needs.length;
  const row = (list: keyof ProjectPath, id: string, title: string) => {
    const on = !path[list].includes(id);
    return (
      <div key={`${list}:${id}`} style={{ padding: '2px 0', display: 'flex', fontSize: 11 }}>
        <DiscSwitch compact hideState label={`track ${title}`} text={title} on={on} accent={accent} onChange={() => onChange(setPathSkip(path, list, id, on))} />
      </div>
    );
  };
  return (
    <div role="group" aria-label="What this project tracks">
      <div style={HEAD}>What this project tracks</div>
      <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? 'Close' : off ? `${off} switched off` : 'Everything'}
      </Button>
      {open && (
        <div>
          {PHASES.map((p) => {
            const mine = milestones.filter((m) => m.phase === p.id);
            if (!mine.length) return null;
            return (
              <div key={p.id}>
                <div style={HEAD}>{signals.format?.phase_labels[p.id]?.label ?? p.label} milestones</div>
                {mine.map((m) => row('skip_milestones', m.id, m.label))}
              </div>
            );
          })}
          <div style={HEAD}>What gets flagged as missing</div>
          {needs.map((n) => row('skip_needs', n.id, n.title))}
        </div>
      )}
    </div>
  );
}
