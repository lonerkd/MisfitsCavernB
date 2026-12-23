// The rules as they are now: the shipped ones with an admin's edits laid over them (Project OS slice 2, BACKLOG 3.63).
// The edits come in `project_state` (rows of public.path_rules: key, patch, off). `applyRuleRows` checks each one
// (./check), ignores any it cannot read, and swaps the result in: the milestone list in ../progress is replaced in
// place, so every reader sees it at once; the roles table, the step edits and the need rules are read from here.
// Nothing here imports the Guide's step text or the role model, so a page that only reads facts does not ship them.

import { MILESTONES, compileMilestones } from '../progress';
import { addedMilestone, addedNeed, addedStep, checkPatch, type AddedNeed, type AddedStep, type MilestonePatch, type NeedPatch, type StepPatch } from './check';
import { PHASES } from '../phases';
import { MILESTONE_RULES, type MilestoneRule } from './milestones';
import { NEED_RULES, type NeedReader, type NeedRule } from './needs';

export interface RuleRow { key: string; patch: unknown; off: boolean }

/** Who usually does each milestone, from the milestone rules in force. Mutated in place by applyRuleRows. */
export const MILESTONE_ROLES: Record<string, string[]> = {};
let milestoneRules: MilestoneRule[] = MILESTONE_RULES;
let needRules = new Map<NeedReader, NeedRule>(NEED_RULES.map((r) => [r.reader, r]));
let stepRules = new Map<string, { off: boolean; patch: StepPatch }>();
let addedSteps: AddedStep[] = [];
let addedNeeds: AddedNeed[] = [];
let signature = '';

function fillRoles() {
  for (const k of Object.keys(MILESTONE_ROLES)) delete MILESTONE_ROLES[k];
  for (const r of milestoneRules) MILESTONE_ROLES[r.id] = r.crafts;
}
fillRoles();

/** The milestone rules in force (shipped, edited, minus the ones switched off). */
export const activeMilestoneRules = (): readonly MilestoneRule[] => milestoneRules;
/** A need's rule in force, or undefined for a reader without one. */
export const needRule = (reader: NeedReader): NeedRule | undefined => needRules.get(reader);
/** A step's edit and off switch in force, if an admin made one. */
export const stepRule = (id: string): { off: boolean; patch: StepPatch } | undefined => stepRules.get(id);
/** The whole new Guide steps an admin added and has not switched off, in the order of their keys. */
export const addedStepRules = (): readonly AddedStep[] => addedSteps;

/** The whole new needs an admin added and has not switched off, in the order of their keys. */
export const addedNeedRules = (): readonly AddedNeed[] => addedNeeds;

/**
 * Lay the admin's rows over the shipped rules. Idempotent: the same rows again change nothing. A row that is not
 * readable (an unknown key, a patch that fails its check) is ignored.
 */
export function applyRuleRows(rows: unknown): void {
  const list = Array.isArray(rows) ? (rows as RuleRow[]) : [];
  const sig = JSON.stringify(list);
  if (sig === signature) return;
  signature = sig;

  const milestonePatches = new Map<string, { off: boolean; patch: MilestonePatch }>();
  const needPatches = new Map<string, { off: boolean; patch: NeedPatch }>();
  const steps = new Map<string, { off: boolean; patch: StepPatch }>();
  for (const row of list) {
    if (!row || typeof row.key !== 'string') continue;
    const [kind, id] = [row.key.slice(0, row.key.indexOf(':')), row.key.slice(row.key.indexOf(':') + 1)];
    if (kind !== 'milestone' && kind !== 'need' && kind !== 'step') continue;
    const checked = checkPatch(kind, row.patch ?? {});
    if (!checked.ok) continue;
    const entry = { off: row.off === true, patch: checked.value };
    if (kind === 'milestone') milestonePatches.set(id, entry as { off: boolean; patch: MilestonePatch });
    else if (kind === 'need') needPatches.set(id, entry as { off: boolean; patch: NeedPatch });
    else steps.set(id, entry as { off: boolean; patch: StepPatch });
  }

  const shippedIds = new Set(MILESTONE_RULES.map((r) => r.id));
  const shipped = MILESTONE_RULES.flatMap((r): MilestoneRule[] => {
    const p = milestonePatches.get(r.id);
    if (!p) return [r];
    if (p.off) return [];
    // A shipped milestone keeps its stage and place: an edit that moves one is not readable, so the shipped rule stands.
    if (p.patch.stage !== undefined || p.patch.place !== undefined) return [r];
    // An edited "done when" no longer matches the shipped "x of y" count, so the count is dropped with it.
    const { progress, applies, ...rest } = r;
    const appliesNow = p.patch.applies === undefined ? applies : p.patch.applies ?? undefined;
    return [{ ...rest, ...(appliesNow ? { applies: appliesNow } : {}), ...(p.patch.done ? {} : progress ? { progress } : {}), label: p.patch.label ?? r.label, hint: p.patch.hint ?? r.hint, crafts: p.patch.crafts ?? r.crafts, done: p.patch.done ?? r.done }];
  });
  // Whole new milestones an admin added: each goes after the shipped ones of its stage, in the order of their keys.
  const added: MilestoneRule[] = [];
  for (const [id, p] of [...milestonePatches].sort(([a], [b]) => a.localeCompare(b))) {
    if (shippedIds.has(id) || p.off) continue;
    const r = addedMilestone(id, p.patch);
    if (r.ok) added.push(r.value);
  }
  milestoneRules = PHASES.flatMap((ph) => [...shipped.filter((r) => r.stage === ph.id), ...added.filter((r) => r.stage === ph.id)]);
  MILESTONES.splice(0, MILESTONES.length, ...compileMilestones(milestoneRules));
  fillRoles();

  needRules = new Map(NEED_RULES.map((r) => {
    const p = needPatches.get(r.reader);
    if (!p) return [r.reader, r] as const;
    return [r.reader, { ...r, label: p.patch.label ?? r.label, capability: p.patch.capability !== undefined ? p.patch.capability : r.capability, off: p.off || r.off }] as const;
  }));
  stepRules = steps;
  addedNeeds = [...needPatches].sort(([a], [b]) => a.localeCompare(b)).flatMap(([id, p]) => {
    if (p.off) return [];
    const r = addedNeed(id, p.patch);
    return r.ok ? [r.value] : [];
  });
  addedSteps = [...steps].sort(([a], [b]) => a.localeCompare(b)).flatMap(([id, p]) => {
    if (p.off) return [];
    const r = addedStep(id, p.patch);
    return r.ok ? [r.value] : [];
  });
}
