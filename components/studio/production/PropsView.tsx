'use client';

import React from 'react';
import EmptyState from '@/components/ui/EmptyState';
import Link from 'next/link';
import { ClipboardList, PenLine } from 'lucide-react';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import { BreakdownByScene, DEPARTMENT_CATEGORIES, useDepartmentElements } from './BreakdownByScene';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { ProgressBar } from '@/components/ui/ProgressBar';

/** The props department's checklist: props, set dressing and vehicles from the breakdown, by scene. Wardrobe is in Costumes and
 *  hair and makeup in Makeup (owner, 2026-12-05: each department shows its own). */
export function PropsView() {
  const { project, scriptId } = useStudio();
  const dept = useDepartmentElements(DEPARTMENT_CATEGORIES.props);

  if (dept.loading) {
    return <div className={s.stack}><p className={s.hint}>Loading breakdown…</p></div>;
  }

  if (dept.elements.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList size={26} />}
        title="No props yet"
        subtitle="Tag elements in the breakdown (Props, Set dressing, Vehicles) and they appear here. Wardrobe is in Costumes, hair and makeup in Makeup."
        action={scriptId ? <Link href="/studio?tab=production&view=breakdown" className={s.btnPrimary}><PenLine size={12} /> Open breakdown</Link> : undefined}
      />
    );
  }

  const total = dept.elements.length;
  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<ClipboardList size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.props} title="Props" purpose="Props, set dressing and vehicles by scene, and whether each is ready." accent={project.accent_color} summary={<>{dept.ready} of {total} ready</>} />
      <ProgressBar value={dept.ready} max={total} label="Ready" tone="ok" size="sm" decorative />
      <BreakdownByScene dept={dept} showCategory />
      <p className={s.hint} style={{ fontSize: 11 }}>
        Status is managed in Production › Breakdown. Wardrobe is in Costumes, hair and makeup in Makeup.
      </p>
    </div>
  );
}
