// Packs compose. A project has one main format (its pack) and may carry companions: a feature with a companion podcast is
// Feature + Podcast. The path it walks is the union of the packs' work: a phase is skipped only when every pack skips it, a
// milestone is dropped only when every pack drops it, and the main pack names the phases (a companion names one only to bring
// back a phase the main pack skips). Approval gates are the union of the packs' (`gatesFor`); they are not part of the composed rules.
// Kept on the project (`settings.packs`, owner only). Pure.

import { PHASES, type FormatRules, type Phase } from './phases';

/** How many companions a project may carry. */
export const MAX_COMPANIONS = 3;

/** The companion names a project saved: strings only, no repeats, never the main format itself, at most MAX_COMPANIONS. */
export function toPacks(raw: unknown, main?: string | null): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const mainKey = (main ?? '').trim().toLowerCase();
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    const name = v.trim();
    if (!name || name.toLowerCase() === mainKey || [...seen].some((s) => s.toLowerCase() === name.toLowerCase())) continue;
    seen.add(name);
    if (seen.size >= MAX_COMPANIONS) break;
  }
  return [...seen];
}

const EMPTY: FormatRules = { phase_labels: {}, skip_phases: [], skip_milestones: [], approval_gates: [] };

/** The main pack's rules with its companions' laid alongside. With no companions, the main rules come back as they were. */
export function composeRules(main: FormatRules | null, companions: FormatRules[]): FormatRules | null {
  if (!companions.length) return main;
  const m = main ?? EMPTY;
  const all = [m, ...companions];
  const skip_phases = m.skip_phases.filter((p) => companions.every((c) => c.skip_phases.includes(p)));
  const skip_milestones = m.skip_milestones.filter((id) => companions.every((c) => c.skip_milestones.includes(id)));
  // A phase the main pack skips but a companion keeps takes that companion's name for it.
  const phase_labels: FormatRules['phase_labels'] = { ...m.phase_labels };
  for (const p of m.skip_phases as Phase[]) {
    if (skip_phases.includes(p) || phase_labels[p]) continue;
    const named = companions.find((c) => !c.skip_phases.includes(p) && c.phase_labels[p]);
    if (named) phase_labels[p] = named.phase_labels[p];
  }
  const out: FormatRules = { ...m, skip_phases, skip_milestones, phase_labels };
  // Phased unless every pack is a space with no phases at all.
  if (all.every((r) => r.phased === false)) out.phased = false; else delete out.phased;
  return out;
}

/** The companions after the owner ticks one on or off. */
export function setPack(packs: string[], name: string, on: boolean, main?: string | null): string[] {
  return toPacks(on ? [...packs, name] : packs.filter((p) => p !== name), main);
}

/** The phases the client must approve before the project leaves them: the main format's gates and its companions', in phase order. */
export function gatesFor(main: readonly Phase[] | undefined, companions: ReadonlyArray<readonly Phase[] | undefined>): Phase[] {
  const all = new Set<Phase>([...(main ?? []), ...companions.flatMap((c) => c ?? [])]);
  return PHASES.map((p) => p.id).filter((id) => all.has(id));
}
