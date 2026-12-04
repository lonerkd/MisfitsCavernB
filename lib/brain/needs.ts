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

import { visibleQuestions, type Answers, type BriefQuestion } from '../brief/core';
import type { GuideView } from '../guides/engine';
import { PHASES, type Phase } from '../os/phases';
import type { Place } from '../os/progress';
import { paperworkGaps, type PaperworkInput } from '../studio/documents';
import { locationKey } from '../studio/locations';
import { moneySummary, type BudgetLine, type HoursLine, type SpendLine } from '../studio/money';
import { readinessByDay, type ReadinessDay, type ReadinessInput, type ReadinessScene } from '../studio/readiness';

export type NeedDomain = 'scenes' | 'casting' | 'paperwork' | 'budget' | 'brief' | 'guide';

export interface ProjectNeed {
  /** Stable id, e.g. 'scenes:cast', 'brief:development', 'paperwork:permit:<id>'. */
  id: string;
  domain: NeedDomain;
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

// Where each scene check is fixed — the same places Readiness sends people.
// The keys are named in the type on purpose: Record<string, Place> let a
// misspelt key (SCENE_PLACE.place) read as undefined and crash Home; with
// the keys listed, a wrong key is a compile error instead.
const SCENE_PLACE: { cast: Place; location: Place; elements: Place; shots: Place; date: Place } = {
  cast: { kind: 'studio', tab: 'production', view: 'crew' },
  location: { kind: 'studio', tab: 'production', view: 'locations' },
  elements: { kind: 'studio', tab: 'production', view: 'breakdown' },
  shots: { kind: 'studio', tab: 'scenes' },
  date: { kind: 'studio', tab: 'production', view: 'schedule' },
};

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
      if (sc) places.add(input.placeOf ? input.placeOf(sc) : locationKey(sc.location));
    }
    const names = Array.from(places).filter(Boolean).sort();
    needs.push({
      id: 'scenes:location', domain: 'scenes', label: 'Location',
      detail: `${list(names)} — ${scenesWord(locationBlocked.length)} blocked`,
      capability: null, unblocks: locationBlocked.length, count: names.length, place: SCENE_PLACE.location,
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
      id: 'scenes:cast', domain: 'scenes', label: 'Cast',
      detail: `Cast ${list(names)} — ${scenesWord(castBlocked.length)} blocked`,
      capability: 'casting.decide', unblocks: castBlocked.length, count: names.length, place: SCENE_PLACE.cast,
    });
  }

  const elementsBlocked = withCheck('elements');
  if (elementsBlocked.length) {
    const unbroken = elementsBlocked.filter((r) => (input.elementsByScene.get(r.sceneId) ?? []).length === 0);
    if (unbroken.length) {
      needs.push({
        id: 'scenes:breakdown', domain: 'scenes', label: 'Breakdown',
        detail: `${scenesWord(unbroken.length)} not broken down`,
        capability: null, unblocks: unbroken.length, count: unbroken.length, place: SCENE_PLACE.elements,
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
        id: 'scenes:elements', domain: 'scenes', label: 'Breakdown',
        detail: `${names.length} element${names.length === 1 ? '' : 's'} not ready: ${list(names)} — ${scenesWord(waiting)} waiting`,
        capability: null, unblocks: waiting, count: names.length, place: SCENE_PLACE.elements,
      });
    }
  }

  const shotsBlocked = withCheck('shots');
  if (shotsBlocked.length) {
    needs.push({
      id: 'scenes:shots', domain: 'scenes', label: 'Shots',
      detail: `No shots planned for ${scenesWord(shotsBlocked.length)}`,
      capability: null, unblocks: shotsBlocked.length, count: shotsBlocked.length, place: SCENE_PLACE.shots,
    });
  }

  const dateBlocked = withCheck('date');
  if (dateBlocked.length) {
    const undatedDays = Array.from(new Set(dateBlocked.map((r) => byId.get(r.sceneId)?.shoot_day).filter((d): d is number => d != null))).sort((a, b) => a - b);
    const unscheduled = dateBlocked.filter((r) => byId.get(r.sceneId)?.shoot_day == null).length;
    if (undatedDays.length) {
      needs.push({
        id: 'scenes:date-days', domain: 'scenes', label: 'Date',
        detail: `Day${undatedDays.length === 1 ? '' : 's'} ${undatedDays.slice(0, 5).join(', ')}${undatedDays.length > 5 ? '…' : ''} ha${undatedDays.length === 1 ? 's' : 've'} no date`,
        capability: null, unblocks: dateBlocked.length - unscheduled, count: undatedDays.length, place: SCENE_PLACE.date,
      });
    }
    if (unscheduled) {
      needs.push({
        id: 'scenes:date-unscheduled', domain: 'scenes', label: 'Date',
        detail: `${scenesWord(unscheduled)} not scheduled`,
        capability: null, unblocks: unscheduled, count: unscheduled, place: SCENE_PLACE.date,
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
      id: `casting:${name}`, domain: 'casting', label: 'Casting',
      detail: `Decide ${name} — ${count} candidate${count === 1 ? '' : 's'} in play`,
      capability: 'casting.decide', unblocks: blockedByCharacter.get(name) ?? 0, count,
      place: { kind: 'studio', tab: 'production', view: 'cast' },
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
        id: `paperwork:${gap.key}`, domain: 'paperwork', label: 'Paperwork',
        detail: `${gap.title} — ${gap.why}`,
        capability: 'paperwork.write',
        unblocks: gap.location_id ? (blockedHere.get(gap.location_id) ?? 0) : 0,
        count: 1, place: { kind: 'studio', tab: 'production', view: 'paperwork' },
      });
    }
  }
  const pending = (input.signing ?? []).filter((r) => r.status === 'pending');
  if (pending.length) {
    needs.push({
      id: 'paperwork:signing', domain: 'paperwork', label: 'Paperwork',
      detail: `${pending.length} document${pending.length === 1 ? '' : 's'} out for signature: ${list(pending.map((r) => r.title).sort(), 2)}`,
      capability: 'paperwork.write', unblocks: 0, count: pending.length,
      place: { kind: 'studio', tab: 'production', view: 'paperwork' },
    });
  }
  return needs;
}

/** The budget: lines nobody has priced, timesheets nobody has approved, approval itself. */
function budgetNeeds(input: ProjectNeedsInput): ProjectNeed[] {
  if (!input.budget) return [];
  const { lines, spend, hours, approved } = input.budget;
  const summary = moneySummary(lines, spend, hours);
  const place: Place = { kind: 'studio', tab: 'production', view: 'money' };
  const needs: ProjectNeed[] = [];
  const unestimated = summary.lines.filter((l) => l.planned === 0);
  if (unestimated.length) {
    needs.push({
      id: 'budget:unestimated', domain: 'budget', label: 'Budget',
      detail: `${unestimated.length} line${unestimated.length === 1 ? '' : 's'} with no amount: ${list(unestimated.map((l) => l.label).sort(), 2)}`,
      capability: 'budget.write', unblocks: 0, count: unestimated.length, place,
    });
  }
  const submitted = hours.filter((h) => h.status === 'submitted');
  if (submitted.length) {
    const pending = summary.labour.pendingHours;
    needs.push({
      id: 'budget:timesheets', domain: 'budget', label: 'Budget',
      detail: `${pending}h of timesheets waiting for approval`,
      capability: 'budget.write', unblocks: 0, count: submitted.length, place,
    });
  }
  if (!approved && lines.length > 0) {
    needs.push({
      id: 'budget:approve', domain: 'budget', label: 'Budget',
      detail: 'The lines are in — approve the budget to lock it',
      capability: null, ownerOnly: true, unblocks: 0, count: lines.length, place,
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
    needs.push({
      id: `brief:${phase}`, domain: 'brief', label: 'Brief',
      detail: `${labelOf(phase)}: ${bucket.total - bucket.open.length} of ${bucket.total} answered — next: ${bucket.open[0].label}`,
      capability: null, unblocks: 0, count: bucket.open.length,
      place: { kind: 'hub', anchor: 'brief' },
    });
  }
  return needs;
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
        id: `guide:${step.id}`, domain: 'guide', label: 'Guide',
        detail: `${step.title} (${phase.label})`,
        capability: null, unblocks: 0, count: 1, place: step.place,
      });
    }
  }
  return needs;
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
    ...guideNeeds(input),
  ];
  return { needs, days, blockedScenes: blockedIds.size, clear: needs.length === 0 };
}
