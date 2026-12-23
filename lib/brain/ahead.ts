import { PHASES } from '@/lib/os/phases';

/**
 * The first need worth naming beside the Next press: a brief need for a phase the project has already left
 * ("Development: 0 of 7 answered" while in Production) stays in the brief room and the Path, not here.
 */
export function firstNeedAhead<T extends { id: string }>(needs: readonly T[], currentPhase: string): T | null {
  const order = PHASES.map((p) => p.id as string);
  const now = order.indexOf(currentPhase);
  return needs.find((n) => {
    if (!n.id.startsWith('brief:') || now < 0) return true;
    const at = order.indexOf(n.id.slice('brief:'.length));
    return at < 0 || at >= now;
  }) ?? null;
}
