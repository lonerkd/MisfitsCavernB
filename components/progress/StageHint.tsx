'use client';

// A stage-aware line for an empty surface (Run D D2): "you're shaping — this
// is the press that matters now, that one can wait." Reads the Studio's shared
// progress; renders nothing past Writing or without a lifecycle.

import React from 'react';
import { lifecycleOf, stageEmptyLine, type StageSurface } from '@/lib/os/lifecycle';
import { localDay } from '@/lib/writing/core';
import { useProgressContext } from './LockedTool';
import p from './progress.module.css';

export function StageHint({ surface }: { surface: StageSurface }) {
  const ctx = useProgressContext();
  if (!ctx?.signals || !ctx.progress) return null;
  const life = lifecycleOf(ctx.signals, ctx.progress, localDay());
  if (!life) return null;
  const line = stageEmptyLine(life.stage, surface);
  if (!line) return null;
  return <p className={p.stageHint} data-stage-hint={surface}>{line}</p>;
}
