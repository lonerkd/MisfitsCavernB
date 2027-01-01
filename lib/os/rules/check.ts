// Checking what an admin writes into a rule (Project OS slice 2, BACKLOG 3.63). A patch is only ever data, so the whole
// risk is a malformed one: this refuses anything that is not a known field, a known fact, a sane length or a sane
// shape, with a sentence an admin can act on. It runs on the Admin › Path screen before a save and again when the rules
// are read, so a bad row (a script, the dashboard) is ignored, never shown half-broken. Pure.

import { EMPTY_SIGNALS, PRODUCTION_VIEWS, type Place, type ProductionView, type StudioSection, type StudioTab } from '../progress';
import { PHASES, type Phase } from '../phases';
import { SECTIONS_BY_TAB } from '../studio-tab-sections';
import type { Condition, CountFact, FlagFact, WordFact } from './condition';
import type { MilestoneRule } from './milestones';
import type { Dept, StepDef } from '../../guides/steps';

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

const entries = Object.entries(EMPTY_SIGNALS);
export const COUNT_FACTS = entries.filter(([, v]) => typeof v === 'number').map(([k]) => k) as CountFact[];
export const FLAG_FACTS = entries.filter(([, v]) => typeof v === 'boolean').map(([k]) => k) as FlagFact[];
export const WORD_FACTS: WordFact[] = ['status', 'project_type', 'visibility'];

const MAX_DEPTH = 5;
const MAX_NODES = 40;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const only = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).find((k) => !keys.includes(k));

/** A condition an admin wrote, checked fact by fact. */
export function checkCondition(x: unknown, known: { questions?: readonly string[] } = {}): Checked<Condition> {
  const key = (k: unknown): string | null => {
    if (typeof k !== 'string' || !/^[a-z][a-z0-9_]{0,40}$/.test(k)) return 'A question is named by its key.';
    return known.questions && !known.questions.includes(k) ? `There is no brief question “${k}”.` : null;
  };
  let nodes = 0;
  const walk = (c: unknown, depth: number): Checked<Condition> => {
    if (++nodes > MAX_NODES) return fail('That condition is too long.');
    if (depth > MAX_DEPTH) return fail('That condition is nested too deeply.');
    if (!isObject(c)) return fail('A condition is a set of fields.');
    switch (c.op) {
      case 'gt': case 'gte': case 'eq': {
        const bad = only(c, ['op', 'fact', 'value']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        if (!COUNT_FACTS.includes(c.fact as CountFact)) return fail(`“${String(c.fact)}” is not a count the project keeps.`);
        const v = c.value;
        if (typeof v === 'number') { if (!Number.isFinite(v) || v < 0 || v > 1_000_000) return fail('A number here is 0 or more.'); }
        else if (!COUNT_FACTS.includes(v as CountFact)) return fail(`“${String(v)}” is not a count the project keeps.`);
        return { ok: true, value: { op: c.op, fact: c.fact as CountFact, value: v as number | CountFact } };
      }
      case 'share': {
        const bad = only(c, ['op', 'fact', 'of', 'percent']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        if (!COUNT_FACTS.includes(c.fact as CountFact) || !COUNT_FACTS.includes(c.of as CountFact)) return fail('A share compares two counts the project keeps.');
        if (typeof c.percent !== 'number' || !(c.percent > 0 && c.percent <= 100)) return fail('A share is 1 to 100 percent.');
        return { ok: true, value: { op: 'share', fact: c.fact as CountFact, of: c.of as CountFact, percent: c.percent } };
      }
      case 'is': {
        const bad = only(c, ['op', 'fact', 'value']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        if (!FLAG_FACTS.includes(c.fact as FlagFact)) return fail(`“${String(c.fact)}” is not a yes-or-no fact.`);
        if (typeof c.value !== 'boolean') return fail('A yes-or-no fact is checked against yes or no.');
        return { ok: true, value: { op: 'is', fact: c.fact as FlagFact, value: c.value } };
      }
      case 'in': {
        const bad = only(c, ['op', 'fact', 'values']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        if (!WORD_FACTS.includes(c.fact as WordFact)) return fail(`“${String(c.fact)}” is not a word fact.`);
        if (!Array.isArray(c.values) || c.values.length === 0 || c.values.length > 12 || !c.values.every((w) => typeof w === 'string' && w.length > 0 && w.length <= 40)) return fail('List one to twelve short words.');
        return { ok: true, value: { op: 'in', fact: c.fact as WordFact, values: c.values as string[] } };
      }
      case 'answered': {
        const bad = only(c, ['op', 'key']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        const e = key(c.key);
        return e ? fail(e) : { ok: true, value: { op: 'answered', key: c.key as string } };
      }
      case 'chose': {
        const bad = only(c, ['op', 'key', 'values']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        const e = key(c.key);
        if (e) return fail(e);
        const v = c.values;
        if (!Array.isArray(v) || v.length < 1 || v.length > 12 || v.some((o) => typeof o !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,40}$/.test(o))) return fail('Pick one to twelve options.');
        return { ok: true, value: { op: 'chose', key: c.key as string, values: v as string[] } };
      }
      case 'atleast': {
        const bad = only(c, ['op', 'key', 'value']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        const e = key(c.key);
        if (e) return fail(e);
        if (typeof c.value !== 'number' || !Number.isFinite(c.value) || Math.abs(c.value) > 1_000_000) return fail('A number is needed.');
        return { ok: true, value: { op: 'atleast', key: c.key as string, value: c.value } };
      }
      case 'items': case 'items_all': {
        const bad = only(c, c.op === 'items' ? ['op', 'kind', 'statuses', 'min'] : ['op', 'kind', 'statuses']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        if (typeof c.kind !== 'string' || !/^[a-z][a-z0-9_]{1,31}$/.test(c.kind)) return fail('A kind is named by its short name (track, chapter, asset).');
        const st = c.statuses;
        const statusesOk = Array.isArray(st) && st.length > 0 && st.length <= 12 && st.every((w) => typeof w === 'string' && w.trim().length > 0 && w.length <= 40);
        if (c.op === 'items_all' && !statusesOk) return fail('Name one to twelve statuses every item must have.');
        if (c.op === 'items' && st !== undefined && !statusesOk) return fail('List one to twelve statuses, or none.');
        if (c.op === 'items_all') return { ok: true, value: { op: 'items_all', kind: c.kind, statuses: st as string[] } };
        if (typeof c.min !== 'number' || !Number.isInteger(c.min) || c.min < 1 || c.min > 10_000) return fail('A number of items is a whole number, 1 or more.');
        return { ok: true, value: { op: 'items', kind: c.kind, min: c.min, ...(st !== undefined ? { statuses: st as string[] } : {}) } };
      }
      case 'all': case 'any': {
        const bad = only(c, ['op', 'of']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        if (!Array.isArray(c.of) || c.of.length === 0) return fail('“All of” and “any of” need at least one condition.');
        const of: Condition[] = [];
        for (const child of c.of) { const r = walk(child, depth + 1); if (!r.ok) return r; of.push(r.value); }
        return { ok: true, value: { op: c.op, of } };
      }
      case 'not': {
        const bad = only(c, ['op', 'of']);
        if (bad) return fail(`Unknown field “${bad}”.`);
        const r = walk(c.of, depth + 1);
        return r.ok ? { ok: true, value: { op: 'not', of: r.value } } : r;
      }
      default: return fail(`Unknown condition “${String(c.op)}”.`);
    }
  };
  return walk(x, 0);
}

export type RuleKind = 'milestone' | 'need' | 'step';
export interface MilestonePatch { label?: string; hint?: string; crafts?: string[]; done?: Condition; applies?: Condition | null; stage?: Phase; place?: Place }
export interface NeedPatch {
  label?: string; capability?: string | null;
  /** Only a need an admin added (`need:added-…`) takes these; a shipped one is found by its reader in code. */
  area?: NeedArea; detail?: string; place?: Place; done?: Condition; applies?: Condition;
}
/** The areas an added need can sit in (lib/brain/needs `NeedDomain`, without the Guide's, which its steps fill). */
export const NEED_AREAS = ['scenes', 'casting', 'paperwork', 'budget', 'brief', 'staffing'] as const;
export type NeedArea = (typeof NEED_AREAS)[number];
export interface StepTextPatch { do?: string; tip?: string; why?: string; how?: string[]; watch?: string }
export interface StepPatch {
  title?: string; hours?: number; text?: StepTextPatch;
  /** Only a step an admin added (`step:added-…`) takes these; a shipped step keeps its own and its row is read for the three above only. */
  phase?: Phase; place?: Place;
  /** Ticks itself when this milestone (shipped or added) is done; without one the step is ticked by hand. */
  milestone?: string;
  /** The guides it is in (workflow ids); absent, every guide. */
  workflows?: string[];
  /** Only for crew in these departments. */
  depts?: Dept[];
}
export type RulePatch = MilestonePatch | NeedPatch | StepPatch;

const text = (v: unknown, name: string, min: number, max: number): string | null =>
  typeof v === 'string' && v.trim().length >= min && v.length <= max ? null : `${name} is ${min === 0 ? 'at most' : `${min} to`} ${max} characters.`;

/**
 * A patch an admin wrote for one kind of rule. Only known fields pass. `known.crafts` and `known.capabilities`, when given, must
 * name every craft and the capability (the role model's; left out when they cannot be loaded, so the shape is still checked).
 */
export function checkPatch(kind: RuleKind, raw: unknown, known: { crafts?: readonly string[]; capabilities?: readonly string[] } = {}): Checked<RulePatch> {
  const knownCrafts = known.crafts;
  if (!isObject(raw)) return fail('A change is a set of fields.');
  if (kind === 'milestone') {
    const bad = only(raw, ['label', 'hint', 'crafts', 'done', 'applies', 'stage', 'place']);
    if (bad) return fail(`Unknown field “${bad}”.`);
    const out: MilestonePatch = {};
    if (raw.stage !== undefined) { if (!PHASES.some((p) => p.id === raw.stage)) return fail('The stage is one of the five phases.'); out.stage = raw.stage as Phase; }
    if (raw.place !== undefined) { const r = checkPlace(raw.place); if (!r.ok) return r; out.place = r.value; }
    if (raw.label !== undefined) { const e = text(raw.label, 'The label', 1, 120); if (e) return fail(e); out.label = (raw.label as string).trim(); }
    if (raw.hint !== undefined) { const e = text(raw.hint, 'The hint', 0, 300); if (e) return fail(e); out.hint = raw.hint as string; }
    if (raw.crafts !== undefined) {
      const c = raw.crafts;
      if (!Array.isArray(c) || c.length === 0 || c.length > 12 || !c.every((x) => typeof x === 'string')) return fail('Name one to twelve crafts.');
      const unknown = knownCrafts ? (c as string[]).filter((x) => !knownCrafts.includes(x)) : [];
      if (unknown.length) return fail(`Not a craft in the role model: ${unknown.join(', ')}.`);
      out.crafts = c as string[];
    }
    if (raw.done !== undefined) { const r = checkCondition(raw.done); if (!r.ok) return r; out.done = r.value; }
    if (raw.applies !== undefined) { if (raw.applies === null) out.applies = null; else { const r = checkCondition(raw.applies); if (!r.ok) return r; out.applies = r.value; } }
    return { ok: true, value: out };
  }
  if (kind === 'need') {
    const bad = only(raw, ['label', 'capability', 'area', 'detail', 'place', 'done', 'applies']);
    if (bad) return fail(`Unknown field “${bad}”.`);
    const out: NeedPatch = {};
    if (raw.label !== undefined) { const e = text(raw.label, 'The label', 1, 60); if (e) return fail(e); out.label = (raw.label as string).trim(); }
    if (raw.capability !== undefined) {
      if (raw.capability !== null && !(typeof raw.capability === 'string' && /^[a-z]+\.[a-z]+$/.test(raw.capability))) return fail('A capability looks like budget.write, or is left empty.');
      if (typeof raw.capability === 'string' && known.capabilities && !known.capabilities.includes(raw.capability)) return fail(`Not a capability in the role model: ${raw.capability}.`);
      out.capability = raw.capability as string | null;
    }
    if (raw.area !== undefined) { if (!(NEED_AREAS as readonly unknown[]).includes(raw.area)) return fail('Pick the area it belongs to.'); out.area = raw.area as NeedArea; }
    if (raw.detail !== undefined) { const e = text(raw.detail, 'What is missing', 1, 200); if (e) return fail(e); out.detail = (raw.detail as string).trim(); }
    if (raw.place !== undefined) { const r = checkPlace(raw.place); if (!r.ok) return r; out.place = r.value; }
    if (raw.done !== undefined) { const r = checkCondition(raw.done); if (!r.ok) return r; out.done = r.value; }
    if (raw.applies !== undefined) { const r = checkCondition(raw.applies); if (!r.ok) return r; out.applies = r.value; }
    return { ok: true, value: out };
  }
  const bad = only(raw, ['title', 'hours', 'text', 'phase', 'place', 'milestone', 'workflows', 'depts']);
  if (bad) return fail(`Unknown field “${bad}”.`);
  const out: StepPatch = {};
  if (raw.phase !== undefined) {
    if (!PHASES.some((ph) => ph.id === raw.phase)) return fail('That is not a phase.');
    out.phase = raw.phase as Phase;
  }
  if (raw.place !== undefined) { const pl = checkPlace(raw.place); if (!pl.ok) return pl; out.place = pl.value; }
  if (raw.milestone !== undefined) {
    if (typeof raw.milestone !== 'string' || !/^[a-z0-9][a-z0-9-]{0,60}$/.test(raw.milestone)) return fail('That is not a milestone.');
    out.milestone = raw.milestone;
  }
  if (raw.workflows !== undefined) {
    if (!Array.isArray(raw.workflows) || raw.workflows.length === 0 || raw.workflows.length > 30 || !raw.workflows.every((w) => typeof w === 'string' && /^[a-z0-9][a-z0-9-]{0,40}$/.test(w))) return fail('Pick at least one guide, or leave it in every guide.');
    out.workflows = [...new Set(raw.workflows as string[])];
  }
  if (raw.depts !== undefined) {
    if (!Array.isArray(raw.depts) || raw.depts.length === 0 || !raw.depts.every((d) => (STEP_DEPTS as readonly unknown[]).includes(d))) return fail('Pick at least one department, or leave it for everyone.');
    out.depts = [...new Set(raw.depts as Dept[])];
  }
  if (raw.title !== undefined) { const e = text(raw.title, 'The title', 1, 120); if (e) return fail(e); out.title = (raw.title as string).trim(); }
  if (raw.hours !== undefined) {
    if (typeof raw.hours !== 'number' || !(raw.hours > 0 && raw.hours <= 200)) return fail('Hours are more than 0 and at most 200.');
    out.hours = raw.hours;
  }
  if (raw.text !== undefined) {
    if (!isObject(raw.text)) return fail('The words are a set of fields.');
    const t = raw.text;
    const badT = only(t, ['do', 'tip', 'why', 'how', 'watch']);
    if (badT) return fail(`Unknown field “${badT}”.`);
    const o: StepTextPatch = {};
    for (const k of ['do', 'tip', 'why', 'watch'] as const) {
      if (t[k] === undefined) continue;
      const e = text(t[k], `“${k}”`, k === 'do' ? 1 : 0, 600); if (e) return fail(e);
      o[k] = t[k] as string;
    }
    if (t.how !== undefined) {
      if (!Array.isArray(t.how) || t.how.length > 12 || !t.how.every((h) => typeof h === 'string' && h.length > 0 && h.length <= 300)) return fail('“how” is up to twelve short lines.');
      o.how = t.how as string[];
    }
    out.text = o;
  }
  return { ok: true, value: out };
}

export const HUB_ANCHORS = ['logline', 'production', 'brief', 'guide'] as const;
/** The parts of a Studio page a link may open on (each is an `id` in its view). */
export const STUDIO_ANCHORS = ['call-sheets', 'casting-board'] as const;
export const STUDIO_TABS: readonly StudioTab[] = ['overview', 'story', 'library', 'production', 'post', 'share'];

/** Where a milestone's work is done, as an admin picked it: a part of the project page, a Studio tab, or a page of the suite. */
export function checkPlace(x: unknown): Checked<Place> {
  if (!isObject(x)) return fail('Where the work is done is a set of fields.');
  if (x.kind === 'hub') {
    const bad = only(x, ['kind', 'anchor']);
    if (bad) return fail(`Unknown field “${bad}”.`);
    if (x.anchor !== undefined && !(HUB_ANCHORS as readonly unknown[]).includes(x.anchor)) return fail('That is not a part of the project page.');
    return { ok: true, value: x.anchor === undefined ? { kind: 'hub' } : { kind: 'hub', anchor: x.anchor as (typeof HUB_ANCHORS)[number] } };
  }
  if (x.kind === 'studio') {
    const bad = only(x, ['kind', 'tab', 'view', 'section', 'anchor']);
    if (bad) return fail(`Unknown field “${bad}”.`);
    if (!STUDIO_TABS.includes(x.tab as StudioTab)) return fail('That is not a Studio tab.');
    if (x.view !== undefined && (x.tab !== 'production' || !(PRODUCTION_VIEWS as readonly unknown[]).includes(x.view))) return fail('That is not a Production view.');
    if (x.section !== undefined && !(SECTIONS_BY_TAB[x.tab as StudioTab] ?? []).includes(x.section as StudioSection)) return fail('That is not a part of that Studio tab.');
    if (x.anchor !== undefined && !(STUDIO_ANCHORS as readonly unknown[]).includes(x.anchor)) return fail('That is not a part of that page.');
    return { ok: true, value: { kind: 'studio', tab: x.tab as StudioTab, ...(x.anchor !== undefined ? { anchor: x.anchor as string } : {}), ...(x.view !== undefined ? { view: x.view as ProductionView } : {}), ...(x.section !== undefined ? { section: x.section as StudioSection } : {}) } };
  }
  if (x.kind === 'path') {
    const bad = only(x, ['kind', 'path']);
    if (bad) return fail(`Unknown field “${bad}”.`);
    // A page of the suite only: starts with one slash, no scheme, no host, no "..".
    if (typeof x.path !== 'string' || x.path.length > 120 || !/^\/(?!\/)[A-Za-z0-9/_-]*(\?[A-Za-z0-9=&_.-]*)?$/.test(x.path) || x.path.includes('..')) return fail('A page of the suite starts with a slash, like /portfolio.');
    return { ok: true, value: { kind: 'path', path: x.path } };
  }
  return fail('Where the work is done is the project page, a Studio tab or a page of the suite.');
}

/** An added milestone's id: `added-` and a slug, so it can never take a shipped milestone's place. */
export const isAddedMilestoneId = (id: string): boolean => /^added-[a-z0-9][a-z0-9-]{0,50}$/.test(id);
/** Added steps are named the same way as added milestones. */
export const isAddedStepId = isAddedMilestoneId;

/** Added needs are named the same way again, so one can never take a reader's place. */
export const isAddedNeedId = isAddedMilestoneId;

export interface AddedNeed { id: string; area: NeedArea; label: string; detail: string; place: Place; done: Condition; applies?: Condition; capability: string | null }

/**
 * A whole new need an admin added (a `need:added-…` row). The brain shows it while its "done when" is not met: it needs an
 * area, a name, what is missing, where to fix it and that condition. It reads the project's facts, like a milestone.
 */
export function addedNeed(id: string, raw: unknown, known: { capabilities?: readonly string[] } = {}): Checked<AddedNeed> {
  if (!isAddedNeedId(id)) return fail('An added need is named added- and a few words.');
  const r = checkPatch('need', raw, known);
  if (!r.ok) return r;
  const p = r.value as NeedPatch;
  if (!p.area) return fail('Pick the area it belongs to.');
  if (!p.label) return fail('Give it a label.');
  if (!p.detail) return fail('Say what is missing.');
  if (!p.place) return fail('Pick where it is fixed.');
  if (!p.done) return fail('Say when it counts as done.');
  return { ok: true, value: { id, area: p.area, label: p.label, detail: p.detail, place: p.place, done: p.done, capability: p.capability ?? null, ...(p.applies ? { applies: p.applies } : {}) } };
}

/** The departments a step can be kept to (the Guide's `Dept`). */
export const STEP_DEPTS: readonly Dept[] = ['direction', 'production', 'writing', 'camera', 'sound', 'art', 'performer', 'post', 'other'];

/** An added step as the Guide reads it: a step's shape, with the guides it is in. */
export type AddedStep = StepDef & { workflows?: string[] };

/**
 * A whole new Guide step an admin added (a `step:added-…` row). It needs a phase, a title, the hours, where the work is done
 * and the checklist line; the longer words are optional. It ticks itself when its milestone is done, or is ticked by hand.
 */
export function addedStep(id: string, raw: unknown): Checked<AddedStep> {
  if (!isAddedStepId(id)) return fail('An added step is named added- and a few words.');
  const r = checkPatch('step', raw);
  if (!r.ok) return r;
  const p = r.value as StepPatch;
  if (!p.phase) return fail('Pick the phase it belongs to.');
  if (!p.title) return fail('Give it a title.');
  if (!p.hours) return fail('Say about how many hours it takes.');
  if (!p.place) return fail('Pick where the work is done.');
  if (!p.text?.do) return fail('Write the checklist line.');
  const t = p.text;
  return {
    ok: true,
    value: {
      id, phase: p.phase, title: p.title, hours: p.hours, place: p.place,
      text: { do: t.do!, tip: t.tip ?? '', why: t.why ?? '', how: t.how ?? [], ...(t.watch ? { watch: t.watch } : {}) },
      ...(p.milestone ? { milestone: p.milestone } : {}),
      ...(p.workflows ? { workflows: p.workflows } : {}),
      ...(p.depts ? { depts: p.depts } : {}),
    },
  };
}

/**
 * A whole new milestone an admin added (a `milestone:added-…` row): the same shape as a shipped one, read from the patch. It
 * needs a stage, a label, where the work is done, when it counts as done and who usually does it; anything less is null and
 * the row is ignored. What it can read is still the project's facts (a new kind of fact is code).
 */
export function addedMilestone(id: string, raw: unknown, known: { crafts?: readonly string[] } = {}): Checked<MilestoneRule> {
  if (!isAddedMilestoneId(id)) return fail('An added milestone is named added- and a few words.');
  const r = checkPatch('milestone', raw, known);
  if (!r.ok) return r;
  const p = r.value as MilestonePatch;
  if (!p.stage) return fail('Pick the stage it belongs to.');
  if (!p.label) return fail('Give it a label.');
  if (!p.place) return fail('Pick where the work is done.');
  if (!p.done) return fail('Say when it counts as done.');
  if (!p.crafts) return fail('Pick who usually does it.');
  return { ok: true, value: { id, stage: p.stage, label: p.label, hint: p.hint ?? '', place: p.place, done: p.done, crafts: p.crafts, ...(p.applies ? { applies: p.applies } : {}) } };
}
