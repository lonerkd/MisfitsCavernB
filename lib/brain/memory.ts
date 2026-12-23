'use client';

// The project brain's memory, client side (Global Brain layer 2): the pure
// derivations every surface shares — which of my decisions are dismissals,
// and what I decided about a given need — plus the hook that loads my
// decision log for a project and keeps it as I decide, in the
// useGuideProgress shape (tagged by project + person, optimistic with
// rollback; a failed save throws and the caller says so). The store is
// lib/supabase/brain-decisions; the database is what makes a dismissal
// survive across sessions and devices — this hook is only its local face.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearBrainDecision,
  listMyBrainDecisions,
  recordBrainDecision,
  type BrainDecision,
  type BrainDecisionKind,
} from '../supabase/brain-decisions';

export type { BrainDecision, BrainDecisionKind };

/** The set recommend() consumes: the needs I have dismissed — never nagged twice. */
export function dismissedNeedIds(decisions: readonly BrainDecision[]): ReadonlySet<string> {
  return new Set(decisions.filter((d) => d.decision === 'dismissed').map((d) => d.need_id));
}

/** What I decided about one need, when I decided anything — how the brain explains a silence. */
export function decisionForNeed(decisions: readonly BrainDecision[], needId: string): BrainDecision | null {
  return decisions.find((d) => d.need_id === needId) ?? null;
}

export interface BrainMemory {
  /** My decisions on this project (empty until the log has loaded). */
  decisions: BrainDecision[];
  /** The dismissed set, derived — feed it to recommend()/brainControls(). */
  dismissed: ReadonlySet<string>;
  /** The log has landed (or failed to — a failed load reads as no decisions, never as someone else's). */
  loaded: boolean;
  /** Record my call about a need. Optimistic; rolls back and throws when the save fails. */
  decide: (needId: string, decision: BrainDecisionKind, reason?: string | null) => Promise<void>;
  /** Say "not this one" about a need — decide(needId, 'dismissed'). */
  dismiss: (needId: string) => Promise<void>;
  /** Take my call back — the need can surface for me again. Optimistic; rolls back and throws on failure. */
  clear: (needId: string) => Promise<void>;
}

const EMPTY: BrainDecision[] = [];

export function useBrainMemory(
  projectId: string | null | undefined,
  userId: string | null | undefined,
): BrainMemory {
  // Tagged with the project and person it belongs to; anything else is
  // empty until loaded, so one project's memory never flashes on another.
  const key = projectId && userId ? `${projectId}|${userId}` : null;
  const [state, setState] = useState<{ key: string; decisions: BrainDecision[]; loaded: boolean } | null>(null);
  const mine = key && state?.key === key ? state : null;
  const decisions = mine?.decisions ?? EMPTY;
  const loaded = mine?.loaded ?? false;
  const latest = useRef<{ key: string; decisions: BrainDecision[] } | null>(null);
  const setDecisions = useCallback((k: string, next: BrainDecision[], isLoaded?: boolean) => {
    latest.current = { key: k, decisions: next };
    setState((st) => ({ key: k, decisions: next, loaded: isLoaded ?? (st?.key === k ? st.loaded : false) }));
  }, []);

  useEffect(() => {
    if (!projectId || !userId || !key) return;
    let alive = true;
    listMyBrainDecisions(projectId, userId)
      .then((rows) => { if (alive) setDecisions(key, rows, true); })
      .catch(() => { if (alive) setState((st) => ({ key, decisions: st?.key === key ? st.decisions : EMPTY, loaded: true })); });
    return () => { alive = false; };
  }, [projectId, userId, key, setDecisions]);

  const decide = useCallback(async (needId: string, decision: BrainDecisionKind, reason?: string | null) => {
    if (!projectId || !userId || !key) return;
    const before = latest.current?.key === key ? latest.current.decisions : EMPTY;
    const now = new Date().toISOString();
    const existing = before.find((d) => d.need_id === needId);
    const row: BrainDecision = {
      need_id: needId, decision, reason: reason ?? null,
      created_at: existing?.created_at ?? now, updated_at: now,
    };
    setDecisions(key, existing ? before.map((d) => (d.need_id === needId ? row : d)) : [...before, row]);
    try {
      await recordBrainDecision(projectId, needId, userId, decision, reason);
    } catch (e) {
      setDecisions(key, before);
      throw e;
    }
  }, [projectId, userId, key, setDecisions]);

  const dismiss = useCallback((needId: string) => decide(needId, 'dismissed'), [decide]);

  const clear = useCallback(async (needId: string) => {
    if (!projectId || !userId || !key) return;
    const before = latest.current?.key === key ? latest.current.decisions : EMPTY;
    setDecisions(key, before.filter((d) => d.need_id !== needId));
    try {
      await clearBrainDecision(projectId, needId, userId);
    } catch (e) {
      setDecisions(key, before);
      throw e;
    }
  }, [projectId, userId, key, setDecisions]);

  const dismissed = useMemo(() => dismissedNeedIds(decisions), [decisions]);
  return { decisions, dismissed, loaded, decide, dismiss, clear };
}
