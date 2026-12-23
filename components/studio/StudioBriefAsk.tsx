'use client';

// The brief's question for this tool, asked in place (brief/guide redesign, Slice 2). The Story, Post and Share tabs own the
// questions their phases ask (what it is, how it is finished, where it goes); each shows the next open one under its header.

import { BriefHints } from '@/components/brief/BriefHints';
import type { AskPlace } from '@/lib/brief';
import { useStudio } from './StudioContext';

export function StudioBriefAsk({ place }: { place: AskPlace }) {
  const { project, isOwner } = useStudio();
  return <BriefHints projectId={project.id} projectTitle={project.title} accent={project.accent_color} ids={[]} place={place} isOwner={isOwner} style={{ marginBottom: 16 }} />;
}
