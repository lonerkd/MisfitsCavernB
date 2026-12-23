// The project brain's needs-read (Project Brain B0): one read over the
// project's own graph that says what the project still needs, behind one
// typed result. Readiness' scene checks are the base; this extends them
// beyond Studio — the brief's unanswered questions, the guide's steps left
// behind, the casting pipeline, the paperwork gaps, the budget lines — so
// the hub, the island and Production's next-up stop each deriving their
// own counters and can share this one. Pure, like Readiness: the caller
// assembles the input from the project's data (the lib/supabase wrappers,
// the Studio hooks) and every surface computes the same answer.
//
// Ranking and the decision rules (what surfaces, for whom, when) live in
// rank.ts (B1); this read only reports. Needs come back grouped by domain
// in a stable order, scene needs first by how many scenes they gate.

import { questionPlaces, visibleQuestions, type Answers, type BriefQuestion } from '../brief/core';
import type { GuideView } from '../guides/engine';
import { PHASES, type Phase } from '../os/phases';
import type { Place } from '../os/progress';
import { paperworkGaps, type PaperworkInput } from '../studio/documents';
import { placeName } from '../studio/locations';
import { moneySummary, type BudgetLine, type HoursLine, type SpendLine } from '../studio/money';
import { addedNeedRules, needRule } from '../os/rules/live';
import { evaluate } from '../os/rules/condition';
import type { ProjectSignals } from '../os/progress';
import type { NeedReader } from '../os/rules/needs';
import { readinessByDay, type ReadinessDay, type ReadinessInput, type ReadinessScene } from '../studio/readiness';

export type NeedDomain = 'scenes' | 'casting' | 'paperwork' | 'budget' | 'brief' | 'guide' | 'staffing';

export interface ProjectNeed {
  /** Stable id, e.g. 'scenes:cast', 'brief:development', 'paperwork:permit:<id>'. */
  id: string;
  domain: NeedDomain;
  /** The rule it comes from (lib/os/rules/needs): its reader. */
  rule?: NeedReader;
  /** What was read, in words, for a need that has no reader in code (one an admin added). */
  read?: string;
  /** The area it belongs to, as the surfaces name it ('Cast', 'Budget'). */
  label: string;
  /** What is missing, in a few words. */
  detail: string;
  /**
   * The capability that acts on it (the lib/roles vocabulary: 'casting.decide',
   * 'budget.write'). Null when no single capability gates it — anyone who can
   * shape the project can do it.
   */
  capability: string | null;
  /** Only the project owner can do this one (approving the budget). */
  ownerOnly?: boolean;
  /** Scenes this need gates: fixing it unblocks that many scenes. 0 when it gates no scene directly. */
  unblocks: number;
  /** How many items the need covers (candidates waiting, lines, documents, questions). */
  count: number;
  /** Where the fix happens. */
  place: Place;
}

export interface ProjectNeedsInput extends ReadinessInput {
  /** Needs this project switched off (`settings.path`): reader names and added need ids. */
  skip?: readonly string[];
  /** The brief: the question catalogue, the project's answers, its format. */
  brief?: { questions: BriefQuestion[]; answers: Answers; format: string | null };
  /** The computed guide for this viewer (lib/guides/engine), when one applies. */
  guide?: GuideView | null;
  /** The casting pipeline: every candidate on the project (listAllCandidates' rows). */
  candidates?: ReadonlyArray<{ character_name: string; status: string }>;
  /** The paperwork gaps read's input (lib/studio/documents). */
  paperwork?: PaperworkInput;
  /** Signature requests (lib/supabase/signing's rows); the pending ones are still out. */
  signing?: ReadonlyArray<{ status: string; title: string }>;
  /** The budget: its lines, its spend, its timesheets, and whether the owner has approved it. */
  budget?: { lines: BudgetLine[]; spend: SpendLine[]; hours: HoursLine[]; approved: boolean };
  /** Staffing (Run D D3): brief-implied crafts nobody confirmed holds, open Jobs posts, candidates in play. */
  /** Per kind of thing the project keeps (episodes, cuts…): how many units lack an answer to a declared question (lib/brain/units). */
  units?: ReadonlyArray<{ kind: string; plural: string; open: number; total: number; next: { unit: string; field: string } }>;
  staffing?: { missingCrafts: string[]; openPosts: number; candidates: number };
  /** The project's facts and brief answers, what the needs an admin added are judged on. */
  facts?: { signals: ProjectSignals; answers: Answers };
}

export interface ProjectNeeds {
  needs: ProjectNeed[];
  /** The scene read the scene needs were aggregated from, for surfaces that also show scenes. */
  days: ReadinessDay[];
  /** Scenes still to shoot that something blocks. */
  blockedScenes: number;
  /** Nothing needs doing — the brain stays quiet. */
  clear: boolean;
}

const list = (names: string[], max = 3) =>
  names.length <= max ? names.join(', ') : `${names.slice(0, max).join(', ')} +${names.length - max}`;

const scenesWord = (n: number) => `${n} scene${n === 1 ? '' : 's'}`;

/**
 * What a need's rule says (lib/os/rules/needs): its reader, what the surfaces call it, who acts on it and
 * where it is fixed. The rule is data; the reader that finds the need is the code around this call.
 */
function ruled(reader: NeedReader, fallback?: Place): Required<Pick<ProjectNeed, 'rule'>> & Pick<ProjectNeed, 'label' | 'capability' | 'ownerOnly' | 'place'> {
  const r = needRule(reader)!;
  return { rule: reader, label: r.label, capability: r.capability, ...(r.ownerOnly ? { ownerOnly: true } : {}), place: r.place ?? fallback ?? { kind: 'hub' } };
}

/** The scene needs: Readiness' blocked scenes, aggregated by what blocks them. */
function sceneNeeds(scenes: ReadinessScene[], input: ProjectNeedsInput, days: ReadinessDay[]): ProjectNeed[] {
  const blocked = days.flatMap((d) => d.scenes).filter((r) => r.state === 'blocked');
  if (blocked.length === 0) return [];
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const withCheck = (id: string) => blocked.filter((r) => r.checks.some((c) => c.id === id && c.state === 'todo'));
  const castOf = input.castOf ?? (() => []);
  const needs: ProjectNeed[] = [];

  const locationBlocked = withCheck('location');
  if (locationBlocked.length) {
    const places = new Set<string>();
    for (const r of locationBlocked) {
      const sc = byId.get(r.sceneId);
      if (sc) places.add(input.placeOf ? input.placeOf(sc) : placeName(sc.location));
    }
    const names = Array.from(places).filter(Boolean).sort();
    needs.push({
      id: 'scenes:location', domain: 'scenes', ...ruled('scenes.location'),
      detail: `Lock down ${list(names)} — ${scenesWord(locationBlocked.length)} blocked`,
      unblocks: locationBlocked.length, count: names.length,
    });
  }

  const castBlocked = withCheck('cast');
  if (castBlocked.length) {
    const uncast = new Set<string>();
    for (const r of castBlocked) {
      const sc = byId.get(r.sceneId);
      for (const name of sc ? castOf(sc) : []) if (!input.cast.has(name)) uncast.add(name);
    }
    const names = Array.from(uncast).sort();
    needs.push({
      id: 'scenes:cast', domain: 'scenes', ...ruled('scenes.cast'),
      detail: `Cast ${list(names)} — ${scenesWord(castBlocked.length)} blocked`,
      unblocks: castBlocked.length, count: names.length,
    });
  }

  const elementsBlocked = withCheck('elements');
  if (elementsBlocked.length) {
    const unbroken = elementsBlocked.filter((r) => (input.elementsByScene.get(r.sceneId) ?? []).length === 0);
    if (unbroken.length) {
      needs.push({
        id: 'scenes:breakdown', domain: 'scenes', ...ruled('scenes.breakdown'),
        detail: `Break down ${scenesWord(unbroken.length)}`,
        unblocks: unbroken.length, count: unbroken.length,
      });
    }
    const notReady = new Set<string>();
    let waiting = 0;
    for (const r of elementsBlocked) {
      const pending = (input.elementsByScene.get(r.sceneId) ?? []).filter((e) => e.status !== 'ready');
      if (pending.length) { waiting++; for (const e of pending) notReady.add(e.name); }
    }
    if (waiting) {
      const names = Array.from(notReady).sort();
      needs.push({
        id: 'scenes:elements', domain: 'scenes', ...ruled('scenes.elements'),
        detail: `${names.length} element${names.length === 1 ? '' : 's'} not ready: ${list(names)} — ${scenesWord(waiting)} waiting`,
        unblocks: waiting, count: names.length,
      });
    }
  }

  const shotsBlocked = withCheck('shots');
  if (shotsBlocked.length) {
    needs.push({
      id: 'scenes:shots', domain: 'scenes', ...ruled('scenes.shots'),
      detail: `Plan shots for ${scenesWord(shotsBlocked.length)}`,
      unblocks: shotsBlocked.length, count: shotsBlocked.length,
    });
  }

  const dateBlocked = withCheck('date');
  if (dateBlocked.length) {
    const undatedDays = Array.from(new Set(dateBlocked.map((r) => byId.get(r.sceneId)?.shoot_day).filter((d): d is number => d != null))).sort((a, b) => a - b);
    const unscheduled = dateBlocked.filter((r) => byId.get(r.sceneId)?.shoot_day == null).length;
    if (undatedDays.length) {
      needs.push({
        id: 'scenes:date-days', domain: 'scenes', ...ruled('scenes.date-days'),
        detail: `Date day${undatedDays.length === 1 ? '' : 's'} ${undatedDays.slice(0, 5).join(', ')}${undatedDays.length > 5 ? '…' : ''}`,
        unblocks: dateBlocked.length - unscheduled, count: undatedDays.length,
      });
    }
    if (unscheduled) {
      needs.push({
        id: 'scenes:date-unscheduled', domain: 'scenes', ...ruled('scenes.date-unscheduled'),
        detail: `Schedule ${scenesWord(unscheduled)}`,
        unblocks: unscheduled, count: unscheduled,
      });
    }
  }

  // References and the script read are optional in Readiness — they help but
  // don't block a shoot day, so they never become needs.
  return needs.sort((a, b) => b.unblocks - a.unblocks);
}

/** Casting beyond the scenes: characters with candidates in play and nobody cast yet. */
function castingNeeds(scenes: ReadinessScene[], input: ProjectNeedsInput, blockedIds: ReadonlySet<string>): ProjectNeed[] {
  if (!input.candidates) return [];
  const castOf = input.castOf ?? (() => []);
  const blockedByCharacter = new Map<string, number>();
  for (const sc of scenes) {
    if (!blockedIds.has(sc.id)) continue;
    for (const name of castOf(sc)) {
      if (!input.cast.has(name)) blockedByCharacter.set(name, (blockedByCharacter.get(name) ?? 0) + 1);
    }
  }
  const inPlay = new Map<string, number>();
  for (const c of input.candidates) {
    if (c.status === 'passed') continue;
    const name = c.character_name.toUpperCase();
    if (input.cast.has(name)) continue;
    inPlay.set(name, (inPlay.get(name) ?? 0) + 1);
  }
  return Array.from(inPlay.entries())
    .map(([name, count]): ProjectNeed => ({
      id: `casting:${name}`, domain: 'casting', ...ruled('casting.decide'),
      detail: `Decide ${name} — ${count} candidate${count === 1 ? '' : 's'} in play`,
      unblocks: blockedByCharacter.get(name) ?? 0, count,
    }))
    .sort((a, b) => b.unblocks - a.unblocks || a.id.localeCompare(b.id));
}

/** The paperwork: the gaps the production itself reads, plus signatures still out. */
function paperworkNeeds(scenes: ReadinessScene[], input: ProjectNeedsInput, blockedIds: ReadonlySet<string>): ProjectNeed[] {
  const needs: ProjectNeed[] = [];
  if (input.paperwork) {
    const blockedHere = new Map<string, number>();
    for (const sc of scenes) if (sc.location_id && blockedIds.has(sc.id)) blockedHere.set(sc.location_id, (blockedHere.get(sc.location_id) ?? 0) + 1);
    for (const gap of paperworkGaps(input.paperwork)) {
      needs.push({
        id: `paperwork:${gap.key}`, domain: 'paperwork', ...ruled('paperwork.gaps'),
        detail: `${gap.title} — ${gap.why}`,
        unblocks: gap.location_id ? (blockedHere.get(gap.location_id) ?? 0) : 0,
        count: 1,
      });
    }
  }
  const pending = (input.signing ?? []).filter((r) => r.status === 'pending');
  if (pending.length) {
    needs.push({
      id: 'paperwork:signing', domain: 'paperwork', ...ruled('paperwork.signing'),
      detail: `${pending.length} document${pending.length === 1 ? '' : 's'} out for signature: ${list(pending.map((r) => r.title).sort(), 2)}`,
      unblocks: 0, count: pending.length,
    });
  }
  return needs;
}

/** The budget: lines nobody has priced, timesheets nobody has approved, approval itself. */
function budgetNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  if (!input.budget) return [];
  const { lines, spend, hours, approved } = input.budget;
  const summary = moneySummary(lines, spend, hours);
  const needs: ProjectNeed[] = [];
  const unestimated = summary.lines.filter((l) => l.planned === 0);
  if (unestimated.length) {
    needs.push({
      id: 'budget:unestimated', domain: 'budget', ...ruled('budget.unestimated'),
      detail: `${unestimated.length} line${unestimated.length === 1 ? '' : 's'} with no amount: ${list(unestimated.map((l) => l.label).sort(), 2)}`,
      unblocks: 0, count: unestimated.length,
    });
  }
  const submitted = hours.filter((h) => h.status === 'submitted');
  if (submitted.length) {
    const pending = summary.labour.pendingHours;
    needs.push({
      id: 'budget:timesheets', domain: 'budget', ...ruled('budget.timesheets'),
      detail: `${pending}h of timesheets waiting for approval`,
      unblocks: 0, count: submitted.length,
    });
  }
  if (!approved && lines.length > 0) {
    needs.push({
      id: 'budget:approve', domain: 'budget', ...ruled('budget.approve'),
      detail: 'The lines are in — approve the budget to lock it',
      unblocks: 0, count: lines.length,
    });
  }
  return needs;
}

/** The brief: questions the project is asked (its format, its earlier answers) that it hasn't answered, by phase. */
function briefNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  if (!input.brief) return [];
  const { questions, answers, format } = input.brief;
  const asked = visibleQuestions(questions, answers, format);
  const byPhase = new Map<Phase, { total: number; open: BriefQuestion[] }>();
  for (const q of asked) {
    const bucket = byPhase.get(q.phase) ?? { total: 0, open: [] };
    bucket.total++;
    if (answers[q.key] == null) bucket.open.push(q);
    byPhase.set(q.phase, bucket);
  }
  const labelOf = (p: Phase) => PHASES.find((x) => x.id === p)?.label ?? p;
  const needs: ProjectNeed[] = [];
  for (const [phase, bucket] of byPhase) {
    if (bucket.open.length === 0) continue;
    // The next question is asked where its answer is felt (Crew, Breakdown), not on a page of questions; elsewhere it stays on the project page.
    const where = questionPlaces(bucket.open[0]).find((p) => p === 'crew' || p === 'breakdown');
    needs.push({
      id: `brief:${phase}`, domain: 'brief', ...ruled('brief.open'),
      ...(where ? { place: { kind: 'studio', tab: 'production', view: where } as Place } : {}),
      detail: `${labelOf(phase)}: ${bucket.total - bucket.open.length} of ${bucket.total} answered — next: ${bucket.open[0].label}`,
      unblocks: 0, count: bucket.open.length,
    });
  }
  return needs;
}

/** Things the project keeps (episodes, cuts…) whose declared questions are not all answered: one need per kind. */
function unitNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  return (input.units ?? []).filter((u) => u.open > 0).map((u) => ({
    id: `units:${u.kind}`, domain: 'brief' as const, ...ruled('units.answers'),
    detail: `${u.plural}: ${u.open} of ${u.total} still lack an answer — next: ${u.next.unit} needs ${u.next.field}`,
    unblocks: 0, count: u.open,
  }));
}

/**
 * The guide: steps left behind in earlier phases, and the guide's own next
 * step. Later steps in the current phase wait behind the next one — the
 * guide is a sequence, so they aren't actionable yet and don't surface.
 */
function guideNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  const guide = input.guide;
  if (!guide) return [];
  const needs: ProjectNeed[] = [];
  for (const phase of guide.phases) {
    for (const step of phase.steps) {
      if (step.done) continue;
      if (step.phaseIndex >= guide.currentIndex && step.id !== guide.next?.id) continue;
      needs.push({
        id: `guide:${step.id}`, domain: 'guide', ...ruled('guide.behind', step.place),
        detail: `${step.title} (${phase.label})`,
        unblocks: 0, count: 1,
      });
    }
  }
  return needs;
}

/**
 * Staffing: the people track as needs. Crafts the brief calls for that nobody
 * confirmed holds (the Crew surface carries each one's Jobs press), and open
 * posts still waiting for a candidate. Uncast roles stay with scenes/casting,
 * which already weigh them by the scenes they block.
 */
function staffingNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  if (!input.staffing) return [];
  const { missingCrafts, openPosts, candidates } = input.staffing;
  const needs: ProjectNeed[] = [];
  if (missingCrafts.length) {
    needs.push({
      id: 'staffing:crafts', domain: 'staffing', ...ruled('staffing.crafts'),
      detail: `Nobody confirmed as ${list(missingCrafts)} — post the role${missingCrafts.length === 1 ? '' : 's'} or recruit`,
      unblocks: 0, count: missingCrafts.length,
    });
  }
  if (openPosts > 0 && candidates === 0) {
    needs.push({
      id: 'staffing:posts', domain: 'staffing', ...ruled('staffing.posts'),
      detail: `${openPosts} open post${openPosts === 1 ? '' : 's'} with no candidates yet`,
      unblocks: 0, count: openPosts,
    });
  }
  return needs;
}

/** The needs an admin added (Admin › Path): shown while their condition is not met. No facts, no claim. */
function addedRuleNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  const facts = input.facts;
  if (!facts) return [];
  return addedNeedRules()
    .filter((r) => (!r.applies || evaluate(r.applies, facts.signals, facts.answers)) && !evaluate(r.done, facts.signals, facts.answers))
    .map((r) => ({
      id: `added:${r.id}`, domain: r.area, label: r.label, detail: r.detail, capability: r.capability,
      read: 'the project’s facts', unblocks: 0, count: 1, place: r.place,
    }));
}

/** The one needs-read: what this project still needs, across every domain the brain reads. */
export function projectNeeds(scenes: ReadinessScene[], input: ProjectNeedsInput): ProjectNeeds {
  const days = readinessByDay(scenes, input);
  const blockedIds = new Set(days.flatMap((d) => d.scenes).filter((r) => r.state === 'blocked').map((r) => r.sceneId));
  const needs = [
    ...sceneNeeds(scenes, input, days),
    ...castingNeeds(scenes, input, blockedIds),
    ...paperworkNeeds(scenes, input, blockedIds),
    ...budgetNeeds(input),
    ...briefNeeds(input),
    ...unitNeeds(input),
    ...guideNeeds(input),
    ...staffingNeeds(input),
    ...addedRuleNeeds(input),
  ].filter((n) => !(n.rule && (needRule(n.rule)?.off || input.skip?.includes(n.rule))) && !(n.id.startsWith('added:') && input.skip?.includes(n.id.slice(6))));
  return { needs, days, blockedScenes: blockedIds.size, clear: needs.length === 0 };
}
