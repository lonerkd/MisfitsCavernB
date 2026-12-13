'use client';
import React from 'react';
import { useStudio } from '@/components/studio/StudioContext';
import { WorldEditor } from '@/components/world/WorldEditor';
import { StageHint } from '@/components/progress/StageHint';

export function WorldView() {
  const { project, isOwner } = useStudio();
  return <><StageHint surface="world" /><WorldEditor projectId={project.id} projectTitle={project.title} accent={project.accent_color} logo={project.logo_url} canEdit={isOwner} /></>;
}
