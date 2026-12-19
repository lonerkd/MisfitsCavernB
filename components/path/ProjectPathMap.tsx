'use client';

// The project page's map (creative core F): the map with the project's pack lens, its format's Studio shape with its companion
// packs (creative core B, `shapeForProject`), the same shape the Studio is drawn from. Loaded on its own below the Path, so the
// formats read and the shape code stay out of the page's first load.

import React, { useMemo } from 'react';
import { useFormats } from '@/lib/formats/formats';
import { shapeForProject } from '@/lib/os/studio-sections';
import type { ProjectProgress } from '@/lib/os/progress';
import { PathMap } from './PathMap';
import { packLens } from './map';

export function ProjectPathMap({ projectId, progress, projectType, packs, accent }: {
  projectId: string;
  progress: ProjectProgress;
  projectType: string | null | undefined;
  packs: unknown;
  accent?: string | null;
}) {
  const { formats } = useFormats();
  const pack = useMemo(() => packLens(shapeForProject(formats, projectType, packs)), [formats, projectType, packs]);
  return <PathMap projectId={projectId} progress={progress} pack={pack} accent={accent} />;
}
