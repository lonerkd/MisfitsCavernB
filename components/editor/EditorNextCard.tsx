'use client';

// The Path's one current step, in the writing room (One Path, BACKLOG 3.57): the same Next card the project page leads with,
// fed the same facts, so the two never disagree. It draws nothing while the guide is off, put away or not set up.

import React from 'react';
import { NextCard } from '@/components/guides/NextCard';
import { useBriefAnswer } from '@/lib/brief';
import { useCurrentUser } from '@/lib/os';
import { useViewAs, effectiveOwner } from '@/lib/os/viewAs';
import type { Project } from '@/lib/os/types';
import type { ProjectSignals } from '@/lib/os/progress';

export function EditorNextCard({ project, signals }: { project: Project; signals: ProjectSignals | null }) {
  const me = useCurrentUser().user;
  const viewAs = useViewAs(project.id);
  const structure = useBriefAnswer(project.id, 'structure');
  if (!signals || !me) return null;
  return (
    <NextCard compact
      projectId={project.id} signals={signals}
      isOwner={effectiveOwner(project.creator_id === me.id, viewAs)}
      format={signals.project_type ?? null}
      structure={typeof structure === 'string' ? structure : null}
      accent={project.accent_color || 'var(--accent)'}
      userId={me.id} role={me.role ?? null}
      projectOff={project.settings?.guidanceOff === true}
    />
  );
}
