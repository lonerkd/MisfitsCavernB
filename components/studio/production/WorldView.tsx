'use client';
import React from 'react';
import { Globe } from 'lucide-react';
import { useStudio } from '@/components/studio/StudioContext';
import { WorldEditor } from '@/components/world/WorldEditor';
import { StageHint } from '@/components/progress/StageHint';
import { ToolHeader } from '../ToolHeader';

/** World canon: the places, rules and lore the story obeys, under the one Studio tool header (design upgrade 3.72). */
export function WorldView() {
  const { project, isOwner } = useStudio();
  return (
    <>
      <StageHint surface="world" />
      <WorldEditor projectId={project.id} projectTitle={project.title} accent={project.accent_color} logo={project.logo_url} canEdit={isOwner}
        header={({ summary, print }) => (
          <ToolHeader icon={<Globe size={16} />} title="World" purpose="The places, rules, lore and timeline the story obeys."
            summary={summary} actions={print} />
        )} />
    </>
  );
}
