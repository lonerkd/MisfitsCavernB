'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CircleDashed, Lightbulb } from 'lucide-react';
import { useProgressContext } from '@/components/progress/LockedTool';
import { accentVars } from '@/components/progress/Bricks';
import { useToast } from '@/components/ui/Toast';
import type { Phase } from '@/lib/os/phases';
import { pushUndo } from '@/lib/os/undo';
import { questionOwner, questionPlaces, rolePost, rolePostHref, useCanShape, useProjectBrief, type AskPlace, type BriefValue, type Move } from '@/lib/brief';
import { Question } from './BriefPanel';
import b from './brief.module.css';
import { PlainButton } from '@/components/ui/PlainButton';

const ICON = { warn: AlertTriangle, gap: CircleDashed, tip: Lightbulb, ask: Lightbulb } as const;

/**
 * The brief's next moves that concern one tool (by move id), where the work
 * is done: roles to fill beside the crew, categories to tag in the breakdown.
 * Shows nothing when there's nothing to say.
 */
export function BriefHints({ projectId, projectTitle, ids, accent, style, place, isOwner = false, format: formatProp, phase: phaseProp }: { projectId: string; projectTitle: string; ids: string[]; accent?: string | null; style?: React.CSSProperties; place?: AskPlace; isOwner?: boolean; /** Where no Studio progress is around (the Lounge): the project's own format and phase. */ format?: string | null; phase?: Phase | null }) {
  const { toast } = useToast();
  const canShape = useCanShape(projectId, isOwner);
  const [undo, setUndo] = React.useState<{ key: string; label: string; before: BriefValue | null } | null>(null);
  const progress = useProgressContext();
  const format = progress?.signals?.project_type ?? formatProp ?? null;
  const phase = progress?.progress?.phased === false ? null : progress?.progress?.current.id ?? phaseProp ?? null; // a Notes project has no phases to hint at
  const brief = useProjectBrief(phase ? projectId : null, format, phase);
  const moves = brief.moves.filter((m: Move) => ids.includes(m.id));

  // Ask in place: the most useful open question whose answer is felt in this tool, one at a time. Answering applies at once
  // and offers Undo; the same answer can be taken back with Ctrl+Z.
  const ask = place && canShape
    ? brief.moves.map((m) => (m.kind === 'ask' && m.question ? brief.questions.find((q) => q.key === m.question) : undefined)).find((q) => q && (questionPlaces(q).includes(place) || questionOwner(q) === place))
    : undefined;
  const answer = async (key: string, label: string, v: BriefValue | null) => {
    const before = brief.answers[key] ?? null;
    try {
      await brief.answer(key, v);
      setUndo({ key, label, before });
      pushUndo(`Answer: ${label}`, async () => { await brief.answer(key, before); }, undefined, undefined, async () => { await brief.answer(key, v); });
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save that', 'error'); }
  };
  const takeBack = async () => {
    if (!undo) return;
    try { await brief.answer(undo.key, undo.before); setUndo(null); } catch (e) { toast(e instanceof Error ? e.message : 'Could not undo that', 'error'); }
  };
  if (!moves.length && !ask && !undo) return null;

  return (
    <aside className={b.panel} style={{ ...accentVars(accent), padding: 14, ...style }} aria-label="From the project brief">
      {(ask || undo) && (
        <div data-testid="ask-in-place" style={{ marginBottom: moves.length ? 12 : 0 }}>
          {ask && <Question q={ask} value={undefined} disabled={false} onAnswer={(v) => void answer(ask.key, ask.label, v)} />}
          {undo && (
            <p className={b.moveDetail} style={{ marginTop: 6 }}>
              Saved, and the suite has fitted itself to it.{' '}
              <PlainButton type="button" className={b.link} onClick={() => void takeBack()}>Undo</PlainButton>
            </p>
          )}
        </div>
      )}
      {moves.length > 0 && <ul className={b.moves}>
        {moves.map((m) => {
          const Icon = ICON[m.kind];
          return (
            <li key={m.id} className={`${b.move} ${b[m.kind]}`}>
              <Icon size={15} className={b.moveIcon} aria-hidden />
              <div>
                <p className={b.moveTitle}>{m.title}</p>
                <p className={b.moveDetail}>{m.detail}</p>
                <div className={b.moveActions}>
                  {m.crafts?.map((craft) => (
                    <Link key={craft} className={b.link} aria-label={`Post a job for a ${craft}`}
                      href={rolePostHref(rolePost(craft, { projectTitle, questions: brief.questions, answers: brief.answers, format, context: brief.context, script: brief.script }))}>
                      Post: {craft}
                    </Link>
                  ))}
                  <Link className={b.link} href={`/projects/${projectId}#brief`}>About this project</Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>}
    </aside>
  );
}
