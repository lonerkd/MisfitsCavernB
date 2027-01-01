import { afterEach, describe, expect, it } from 'vitest';
import { computeGuide } from '@/lib/guides/engine';
import { WORKFLOW_BY_ID } from '@/lib/guides/workflows';
import { DEFAULT_PROFILE } from '@/lib/guides/profile';
import { projectNeeds } from '@/lib/brain/needs';
import { EMPTY_SIGNALS, MILESTONES } from '../progress';
import { addedMilestone, addedStep, checkCondition, checkPatch, checkPlace } from './check';
import { addedStepRules, applyRuleRows, MILESTONE_ROLES, needRule } from './live';
import { MILESTONE_RULES } from './milestones';

afterEach(() => applyRuleRows([]));

const row = (key: string, patch: unknown, off = false) => ({ key, patch, off });
const milestone = (id: string) => MILESTONES.find((m) => m.id === id);

describe('an admin’s edits to the rules', () => {
  it('change a milestone’s words, who does it and when it counts as done, everywhere at once', () => {
    const before = MILESTONES.length;
    applyRuleRows([row('milestone:references', { label: 'Gather three references', crafts: ['Director'], done: { op: 'gte', fact: 'media', value: 3 } })]);
    const m = milestone('references')!;
    expect(m.label).toBe('Gather three references');
    expect(m.done({ ...EMPTY_SIGNALS, media: 3 })).toBe(true);
    expect(m.done({ ...EMPTY_SIGNALS, media: 2 })).toBe(false);
    expect(m.reads).toEqual(['media']);
    expect(MILESTONE_ROLES.references).toEqual(['Director']);
    expect(MILESTONES.length).toBe(before);
    applyRuleRows([]);
    expect(milestone('references')!.label).toBe('Gather five references');
    expect(milestone('references')!.done({ ...EMPTY_SIGNALS, media: 3 })).toBe(false);
    expect(MILESTONE_ROLES.references).toContain('Production designer');
  });

  it('drop the shipped "x of y" count when the done-when is edited, and keep it when only the words are', () => {
    const m = () => MILESTONES.find((x) => x.id === 'notes-resolved')!;
    expect(m().progress).toBeTypeOf('function');
    applyRuleRows([row('milestone:notes-resolved', { done: { op: 'gte', fact: 'post_notes', value: 3 } })]);
    expect(m().progress).toBeUndefined();
    applyRuleRows([row('milestone:notes-resolved', { label: 'Answer every note' })]);
    expect(m().progress).toBeTypeOf('function');
  });

  it('switch a milestone off: it leaves the list, and the Guide step that ticks from it leaves too', () => {
    const guide = () => computeGuide({ workflow: WORKFLOW_BY_ID.short, profile: DEFAULT_PROFILE, signals: EMPTY_SIGNALS, ticked: [] });
    const has = (id: string) => guide().phases.some((p) => p.steps.some((s) => s.id === id));
    expect(has('references')).toBe(true);
    applyRuleRows([row('milestone:references', {}, true)]);
    expect(milestone('references')).toBeUndefined();
    expect(has('references')).toBe(false);
    applyRuleRows([]);
    expect(has('references')).toBe(true);
  });

  it('retitle a step, change its hours and words, or switch it off', () => {
    const guide = () => computeGuide({ workflow: WORKFLOW_BY_ID.short, profile: DEFAULT_PROFILE, signals: EMPTY_SIGNALS, ticked: [] });
    const step = (id: string) => guide().phases.flatMap((p) => p.steps).find((s) => s.id === id);
    applyRuleRows([row('step:draft', { title: 'Draft it fast', text: { do: 'Write a draft this month.' } })]);
    expect(step('draft')).toMatchObject({ title: 'Draft it fast', text: expect.objectContaining({ do: 'Write a draft this month.' }) });
    applyRuleRows([row('step:draft', {}, true)]);
    expect(step('draft')).toBeUndefined();
    applyRuleRows([]);
    expect(step('draft')?.title).not.toBe('Draft it fast');
  });

  it('relabel a need, change who acts on it, or switch it off', () => {
    const input = { cast: new Set(), locations: new Map(), elementsByScene: new Map(), shotsByScene: new Map(), signing: [{ status: 'pending', title: 'Release' }] } as never;
    applyRuleRows([row('need:paperwork.signing', { label: 'Signatures', capability: 'budget.write' })]);
    expect(needRule('paperwork.signing')).toMatchObject({ label: 'Signatures', capability: 'budget.write' });
    expect(projectNeeds([], input).needs.find((n) => n.rule === 'paperwork.signing')).toMatchObject({ label: 'Signatures', capability: 'budget.write' });
    applyRuleRows([row('need:paperwork.signing', {}, true)]);
    expect(projectNeeds([], input).needs.some((n) => n.rule === 'paperwork.signing')).toBe(false);
  });

  it('ignore a row they cannot read: an unknown key, a bad patch, a fact that does not exist', () => {
    applyRuleRows([
      row('milestone:nope', { label: 'x' }), row('thing:logline', {}),
      row('milestone:logline', { label: '' }), row('milestone:script', { done: { op: 'gt', fact: 'dollars', value: 1 } }),
      row('milestone:characters', { surprise: true }), null, { key: 7 },
    ] as never);
    expect(milestone('logline')!.label).toBe('Write the logline');
    expect(milestone('script')!.done({ ...EMPTY_SIGNALS, scripts: 1 })).toBe(true);
    expect(milestone('characters')!.label).toBe('Build a character');
    applyRuleRows('not a list');
    expect(MILESTONES.length).toBe(MILESTONE_RULES.length);
  });
});

describe('a whole new milestone an admin added', () => {
  const extra = { stage: 'pre-production', label: 'Book the rehearsal', hint: 'A day with the cast before the shoot.', place: { kind: 'studio', tab: 'production', view: 'rehearsal' },
    done: { op: 'gt', fact: 'shots', value: 4 }, crafts: ['Director'] };
  it('joins the list after the shipped milestones of its stage, done when its condition holds, with who does it', () => {
    applyRuleRows([row('milestone:added-book-the-rehearsal', extra)]);
    const m = milestone('added-book-the-rehearsal')!;
    expect(m).toMatchObject({ phase: 'pre-production', label: 'Book the rehearsal', place: extra.place, reads: ['shots'] });
    expect(m.done({ ...EMPTY_SIGNALS, shots: 5 })).toBe(true);
    expect(m.done({ ...EMPTY_SIGNALS, shots: 4 })).toBe(false);
    expect(MILESTONE_ROLES['added-book-the-rehearsal']).toEqual(['Director']);
    expect(MILESTONES.length).toBe(MILESTONE_RULES.length + 1);
    const ids = MILESTONES.map((x) => x.id);
    // After the last shipped milestone of its stage (a pack's own milestones are shipped too, after the film ones).
    const lastShipped = MILESTONE_RULES.filter((r) => r.stage === 'pre-production').at(-1)!.id;
    expect(ids.indexOf('added-book-the-rehearsal')).toBe(ids.indexOf(lastShipped) + 1);
    applyRuleRows([]);
    expect(milestone('added-book-the-rehearsal')).toBeUndefined();
  });
  it('can belong only to the projects whose brief says so', () => {
    applyRuleRows([row('milestone:added-book-the-rehearsal', { ...extra, applies: { op: 'chose', key: 'goal', values: ['festivals'] } })]);
    const m = milestone('added-book-the-rehearsal')!;
    expect(m.applies?.({ ...EMPTY_SIGNALS, answers: { goal: 'portfolio' } } as never)).toBe(false);
    expect(m.done({ ...EMPTY_SIGNALS, answers: { goal: 'portfolio' } } as never)).toBe(true);
  });
  it('is left out when switched off, incomplete or misnamed, and cannot move a shipped milestone', () => {
    applyRuleRows([
      row('milestone:added-off', extra, true), row('milestone:added-no-place', { ...extra, place: undefined }),
      row('milestone:added-no-done', { ...extra, done: undefined }), row('milestone:custom-thing', extra),
      row('milestone:added-bad-place', { ...extra, place: { kind: 'path', path: 'https://evil.example' } }),
      row('milestone:logline', { stage: 'delivery' }), row('milestone:script', { place: { kind: 'hub' } }),
    ]);
    expect(MILESTONES.length).toBe(MILESTONE_RULES.length);
    expect(milestone('logline')!.phase).toBe('development');
    expect(milestone('script')!.place).toEqual({ kind: 'path', path: '/editor' });
  });
  it('checks where the work is done: a part of the project page, a Studio tab or view, or a page of the suite', () => {
    expect(checkPlace({ kind: 'hub', anchor: 'production' })).toMatchObject({ ok: true });
    expect(checkPlace({ kind: 'studio', tab: 'post', section: 'pipeline' })).toMatchObject({ ok: true });
    expect(checkPlace({ kind: 'studio', tab: 'story', section: 'pipeline' })).toMatchObject({ ok: false });
    expect(checkPlace({ kind: 'studio', tab: 'story', view: 'schedule' })).toMatchObject({ ok: false });
    expect(checkPlace({ kind: 'studio', tab: 'production', view: 'schedule', anchor: 'call-sheets' })).toMatchObject({ ok: true });
    expect(checkPlace({ kind: 'studio', tab: 'production', view: 'schedule', anchor: 'x"y' })).toMatchObject({ ok: false });
    expect(checkPlace({ kind: 'path', path: '/portfolio' })).toMatchObject({ ok: true });
    for (const path of ['//evil.example', 'https://x.y', '/a/../b', 'portfolio', '/a b']) expect(checkPlace({ kind: 'path', path }), path).toMatchObject({ ok: false });
    expect(addedMilestone('added-x', { ...extra, crafts: ['Wizard'] }, { crafts: ['Director'] })).toMatchObject({ ok: false });
    // Every shipped milestone's place passes, so an admin's picker can offer any of them.
    for (const r of MILESTONE_RULES) expect(checkPlace(JSON.parse(JSON.stringify(r.place))), r.id).toMatchObject({ ok: true });
  });
});

describe('a whole new Guide step an admin added', () => {
  const step = { phase: 'pre-production', title: 'Walk the set with the DP', hours: 3, place: { kind: 'studio', tab: 'production', view: 'locations' },
    text: { do: 'Walk each set with the DP and agree the first shot.' } };
  const guideOf = (wf = 'short', o: Record<string, unknown> = {}) => computeGuide({ workflow: WORKFLOW_BY_ID[wf], profile: { ...DEFAULT_PROFILE, team: 'small', experience: 'some' }, signals: { ...EMPTY_SIGNALS, status: 'pre-production' }, ticked: [], ...o });
  const ids = (g: ReturnType<typeof guideOf>) => g.phases.flatMap((p) => p.steps.map((x) => x.id));
  it('joins every guide after the steps of its phase, ticked by hand', () => {
    applyRuleRows([row('step:added-walk-the-set', step)]);
    const g = guideOf();
    const pre = g.phases.find((p) => p.id === 'pre-production')!.steps;
    expect(pre.at(-1)).toMatchObject({ id: 'added-walk-the-set', title: 'Walk the set with the DP', auto: false, done: false, text: { do: step.text.do } });
    expect(ids(guideOf('feature'))).toContain('added-walk-the-set');
    expect(ids(guideOf('short', { ticked: ['added-walk-the-set'] }))).toContain('added-walk-the-set');
    expect(guideOf('short', { ticked: ['added-walk-the-set'] }).phases.flatMap((p) => p.steps).find((x) => x.id === 'added-walk-the-set')!.done).toBe(true);
    applyRuleRows([]);
    expect(ids(guideOf())).not.toContain('added-walk-the-set');
  });
  it('can follow a milestone, keep to some guides or departments, and be switched off', () => {
    applyRuleRows([row('step:added-walk-the-set', { ...step, milestone: 'call-sheet', workflows: ['feature'] })]);
    expect(ids(guideOf('short'))).not.toContain('added-walk-the-set');
    const s = guideOf('feature').phases.flatMap((p) => p.steps).find((x) => x.id === 'added-walk-the-set')!;
    expect(s.auto).toBe(true);
    applyRuleRows([row('step:added-walk-the-set', { ...step, depts: ['camera'] })]);
    expect(ids(guideOf('on-the-crew', { dept: 'camera' }))).toContain('added-walk-the-set');
    expect(ids(guideOf('on-the-crew', { dept: 'sound' }))).not.toContain('added-walk-the-set');
    applyRuleRows([row('step:added-walk-the-set', step, true)]);
    expect(addedStepRules()).toEqual([]);
  });
  it('is left out when incomplete or misnamed, and cannot move a shipped step', () => {
    applyRuleRows([
      row('step:added-no-line', { ...step, text: {} }), row('step:added-no-place', { ...step, place: undefined }),
      row('step:walk-the-set', step), row('step:added-bad-dept', { ...step, depts: ['wizardry'] }),
      row('step:logline', { phase: 'delivery', place: { kind: 'hub' }, title: 'Write the logline again' }),
    ]);
    expect(addedStepRules()).toEqual([]);
    const logline = guideOf('short', { signals: { ...EMPTY_SIGNALS, status: 'concept' } }).phases.flatMap((p) => p.steps).find((x) => x.id === 'logline');
    expect(logline).toMatchObject({ phase: 'development', title: 'Write the logline again' });
    expect(addedStep('added-x', { ...step, workflows: [] })).toMatchObject({ ok: false });
    expect(addedStep('added-x', step)).toMatchObject({ ok: true, value: { text: { tip: '', why: '', how: [] } } });
  });
});

describe('checking what an admin wrote', () => {
  it('accepts every shipped condition (so the editor can start from one)', async () => {
    const { MILESTONE_RULES } = await import('./milestones');
    for (const r of MILESTONE_RULES) expect(checkCondition(JSON.parse(JSON.stringify(r.done))), r.id).toMatchObject({ ok: true });
  });
  it('refuses unknown facts, types, fields, empty lists and deep or huge trees, in words', () => {
    expect(checkCondition({ op: 'gt', fact: 'logline', value: 1 })).toMatchObject({ ok: false });
    expect(checkCondition({ op: 'is', fact: 'scenes', value: true })).toMatchObject({ ok: false });
    expect(checkCondition({ op: 'gt', fact: 'scenes', value: -1 })).toMatchObject({ ok: false });
    expect(checkCondition({ op: 'gt', fact: 'scenes', value: 1, extra: 1 })).toMatchObject({ ok: false, error: expect.stringContaining('extra') });
    expect(checkCondition({ op: 'all', of: [] })).toMatchObject({ ok: false });
    expect(checkCondition({ op: 'rm -rf' })).toMatchObject({ ok: false });
    let deep: unknown = { op: 'gt', fact: 'scenes', value: 0 };
    for (let i = 0; i < 8; i++) deep = { op: 'not', of: deep };
    expect(checkCondition(deep)).toMatchObject({ ok: false });
    expect(checkCondition({ op: 'all', of: Array.from({ length: 50 }, () => ({ op: 'gt', fact: 'scenes', value: 0 })) })).toMatchObject({ ok: false });
  });
  it('checks crafts against the role model when it is given', () => {
    expect(checkPatch('milestone', { crafts: ['Wizard'] }, { crafts: ['Director'] })).toMatchObject({ ok: false });
    expect(checkPatch('milestone', { crafts: ['Director'] }, { crafts: ['Director'] })).toMatchObject({ ok: true });
    expect(checkPatch('need', { capability: 'budget' })).toMatchObject({ ok: false });
    expect(checkPatch('need', { capability: 'budjet.write' }, { capabilities: ['budget.write'] })).toMatchObject({ ok: false });
    expect(checkPatch('need', { capability: 'budget.write' }, { capabilities: ['budget.write'] })).toMatchObject({ ok: true });
    expect(checkPatch('step', { hours: 0 })).toMatchObject({ ok: false });
  });
});
