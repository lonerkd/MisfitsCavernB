import { describe, expect, it } from 'vitest';
import { FACT_SOURCES } from '../fact-sources';
import { EMPTY_SIGNALS, MILESTONES, type ProjectSignals } from '../progress';
import { PHASES } from '../phases';
import { evaluate, explain, factsOf, progressOf, type Condition } from './condition';
import { MILESTONE_RULES } from './milestones';

// The milestones as they were written in code before they became rules (lib/os/progress.ts, 2026-12-05).
// The rules must give exactly these answers on every project.
type Legacy = { done: (s: ProjectSignals) => boolean; progress?: (s: ProjectSignals) => { value: number; of: number } };
const LEGACY: Record<string, Legacy> = {
  logline: { done: (s) => s.logline },
  script: { done: (s) => s.scripts > 0 },
  characters: { done: (s) => s.characters > 0 },
  beats: { done: (s) => s.beats >= 3, progress: (s) => ({ value: Math.min(s.beats, 3), of: 3 }) },
  references: { done: (s) => s.media >= 5, progress: (s) => ({ value: Math.min(s.media, 5), of: 5 }) },
  // 2027-01-01 (3.52): a format can ask for named crew roles; with none asked the answer is the old one.
  crew: { done: (s) => s.crew_confirmed > 0 && s.crew_roles_filled >= s.crew_roles_required, progress: (s) => ({ value: s.crew_roles_filled, of: s.crew_roles_required }) },
  breakdown: { done: (s) => s.breakdown_elements > 0 },
  'lock-script': { done: (s) => s.revisions > 0 },
  locations: { done: (s) => s.locations > 0 && s.locations_confirmed >= s.locations, progress: (s) => ({ value: s.locations_confirmed, of: s.locations }) },
  permits: { done: (s) => s.locations > 0 && s.permits_open === 0 },
  casting: { done: (s) => s.castings > 0 },
  'casting-complete': { done: (s) => s.cast_roles > 0 && s.cast_roles_cast >= s.cast_roles, progress: (s) => ({ value: s.cast_roles_cast, of: s.cast_roles }) },
  shots: { done: (s) => s.shots > 0 },
  budget: { done: (s) => s.budget_lines > 0 },
  'budget-approved': { done: (s) => s.budget_approved },
  schedule: { done: (s) => s.call_sheets > 0 },
  'call-sheet': { done: (s) => s.call_sheets_issued > 0 },
  'wrap-first': { done: (s) => s.scenes_wrapped > 0 },
  'wrap-all': { done: (s) => s.scenes > 0 && s.scenes_wrapped >= s.scenes, progress: (s) => ({ value: s.scenes_wrapped, of: s.scenes }) },
  tasks: { done: (s) => s.tasks > 0 && s.tasks_done >= s.tasks, progress: (s) => ({ value: s.tasks_done, of: s.tasks }) },
  cut: { done: (s) => s.cuts > 0 },
  notes: { done: (s) => s.post_notes > 0 },
  'notes-resolved': { done: (s) => s.post_notes > 0 && s.post_notes_open === 0, progress: (s) => ({ value: s.post_notes - s.post_notes_open, of: s.post_notes }) },
  'cut-locked': { done: (s) => s.cuts_locked > 0 },
  pipeline: { done: (s) => s.stages > 0 && s.stages_done >= s.stages, progress: (s) => ({ value: s.stages_done, of: s.stages }) },
  deliverables: { done: (s) => s.deliverables > 0 && s.deliverables_done >= s.deliverables, progress: (s) => ({ value: s.deliverables_done, of: s.deliverables }) },
  share: { done: (s) => (s.visibility === 'link' || s.visibility === 'public') && ['delivery', 'released', 'completed'].includes(s.status ?? '') },
  festival: { done: (s) => s.festivals_submitted > 0 },
  portfolio: { done: (s) => s.portfolio > 0 },
};

/** A seeded run of projects: every count from 0 to 6 (so equal, smaller and larger pairs all occur), every flag, every visibility. */
function projects(n: number): ProjectSignals[] {
  let seed = 7;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const out: ProjectSignals[] = [EMPTY_SIGNALS];
  for (let i = 0; i < n; i++) {
    const s: Record<string, unknown> = { ...EMPTY_SIGNALS };
    for (const [k, v] of Object.entries(EMPTY_SIGNALS)) {
      if (typeof v === 'number') s[k] = Math.floor(rand() * 7);
      else if (typeof v === 'boolean') s[k] = rand() < 0.5;
    }
    s.visibility = [null, 'private', 'link', 'public'][Math.floor(rand() * 4)];
    s.status = [null, 'concept', 'pre-production', 'production', 'post-production', 'delivery', 'released', 'completed'][Math.floor(rand() * 8)];
    out.push(s as unknown as ProjectSignals);
  }
  return out;
}

describe('the milestone rules', () => {
  it('replace every milestone that was code, in the same order, and nothing else', () => {
    // The packs' own milestones (creative core, `formats`) came after the code was replaced; they are pinned in packs-milestones.test.ts.
    expect(MILESTONE_RULES.filter((r) => !r.formats).map((r) => r.id)).toEqual(Object.keys(LEGACY));
    expect(new Set(MILESTONE_RULES.map((r) => r.id)).size).toBe(MILESTONE_RULES.length);
  });

  it('give exactly the answers the code gave, done and progress, on 3,000 projects', () => {
    const grid = projects(3000);
    for (const m of MILESTONES.filter((x) => !x.formats)) {
      const old = LEGACY[m.id];
      for (const s of grid) {
        expect(m.done(s), `${m.id} done`).toBe(old.done(s));
        expect(m.progress?.(s) ?? null, `${m.id} progress`).toEqual(old.progress?.(s) ?? null);
      }
    }
  });

  it('every rule reads at least one fact, and every fact it reads is a real one with a known source', () => {
    for (const r of MILESTONE_RULES) {
      const facts = factsOf(r.done, r.progress);
      expect(facts.length, r.id).toBeGreaterThan(0);
      for (const f of facts) expect(FACT_SOURCES.signals[f], `${r.id} reads ${f}`).toBeTruthy();
    }
    for (const m of MILESTONES) expect(m.reads).toEqual(factsOf(MILESTONE_RULES.find((r) => r.id === m.id)!.done, MILESTONE_RULES.find((r) => r.id === m.id)!.progress));
  });

  it('every rule belongs to a real stage and names who usually does it', () => {
    const stages = PHASES.map((p) => p.id);
    for (const r of MILESTONE_RULES) {
      expect(stages, r.id).toContain(r.stage);
      expect(r.crafts.length, r.id).toBeGreaterThan(0);
    }
  });

  it('are plain data: they survive a round trip through JSON unchanged (what the rules table will store)', () => {
    expect(JSON.parse(JSON.stringify(MILESTONE_RULES))).toEqual(MILESTONE_RULES);
  });
});

describe('the condition language', () => {
  const s: ProjectSignals = { ...EMPTY_SIGNALS, scenes: 4, scenes_wrapped: 4, post_notes: 5, post_notes_open: 2, budget_approved: true, visibility: 'link' };
  it('compares counts with numbers and with other counts', () => {
    expect(evaluate({ op: 'gte', fact: 'scenes_wrapped', value: 'scenes' }, s)).toBe(true);
    expect(evaluate({ op: 'gt', fact: 'scenes_wrapped', value: 'scenes' }, s)).toBe(false);
    expect(evaluate({ op: 'eq', fact: 'post_notes_open', value: 2 }, s)).toBe(true);
  });
  it('tests flags and words, and combines with all, any and not', () => {
    const c: Condition = { op: 'all', of: [{ op: 'is', fact: 'budget_approved', value: true }, { op: 'not', of: { op: 'in', fact: 'visibility', values: ['public'] } }] };
    expect(evaluate(c, s)).toBe(true);
    expect(evaluate({ op: 'any', of: [{ op: 'gt', fact: 'cuts', value: 0 }, { op: 'in', fact: 'visibility', values: ['public'] }] }, s)).toBe(false);
    expect(evaluate({ op: 'in', fact: 'status', values: ['production'] }, s)).toBe(false); // nothing is not a word
  });
  it('counts progress, capped only when asked', () => {
    expect(progressOf({ value: { minus: ['post_notes', 'post_notes_open'] }, of: 'post_notes' }, s)).toEqual({ value: 3, of: 5 });
    expect(progressOf({ value: 'post_notes', of: 3, cap: true }, s)).toEqual({ value: 3, of: 3 });
  });
  it('says what it read and the values it saw', () => {
    const c: Condition = { op: 'all', of: [{ op: 'gt', fact: 'scenes', value: 0 }, { op: 'gte', fact: 'scenes_wrapped', value: 'scenes' }] };
    expect(factsOf(c)).toEqual(['scenes', 'scenes_wrapped']);
    expect(explain(factsOf(c), s)).toEqual([{ fact: 'scenes', value: 4 }, { fact: 'scenes_wrapped', value: 4 }]);
  });
});

describe('the guide steps as data', () => {
  // The six checks that were code in lib/guides/steps.ts before they became conditions (2026-12-05).
  const paperworkDone = (s: ProjectSignals) => s.documents_done > 0 && s.documents_open === 0;
  const LEGACY_AUTO: Record<string, { auto: (s: ProjectSignals) => boolean; tickable?: (s: ProjectSignals) => boolean }> = {
    'table-read': { auto: (s) => s.scenes > 0 && s.scenes_read * 5 >= s.scenes * 4 },
    access: { auto: paperworkDone, tickable: (s) => s.documents === 0 },
    breakdown: { auto: (s) => s.breakdown_elements > 0 },
    revisions: { auto: (s) => s.revisions > 0 },
    paperwork: { auto: paperworkDone, tickable: (s) => s.documents === 0 },
    'record-episodes': { auto: (s) => s.media > 0 },
    backup: { auto: (s) => s.offloads > 0 && s.offloads_pending === 0 },
    'crew-call': { auto: (s) => s.my_sheets_seen > 0 },
    'crew-hours': { auto: (s) => s.my_hours > 0 },
  };

  it('the checks that were code give the same answers as conditions, on 3,000 projects (and every scene count up to 40 for the table read)', async () => {
    const { STEPS } = await import('@/lib/guides/steps');
    expect(Object.values(STEPS).filter((d) => d.auto).map((d) => d.id).sort()).toEqual(Object.keys(LEGACY_AUTO).sort());
    const grid = projects(3000);
    for (let scenes = 0; scenes <= 40; scenes++) for (let read = 0; read <= scenes; read++) grid.push({ ...EMPTY_SIGNALS, scenes, scenes_read: read });
    for (const [id, old] of Object.entries(LEGACY_AUTO)) {
      const d = STEPS[id];
      for (const s of grid) {
        expect(evaluate(d.auto!, s), `${id} auto`).toBe(old.auto(s));
        expect(d.tickable ? evaluate(d.tickable, s) : false, `${id} tickable`).toBe(old.tickable ? old.tickable(s) : false);
      }
    }
  });

  it('every step is plain data that reads only real facts and names a real milestone', async () => {
    const { STEPS } = await import('@/lib/guides/steps');
    expect(JSON.parse(JSON.stringify(STEPS))).toEqual(STEPS);
    for (const d of Object.values(STEPS)) {
      if (d.milestone) expect(MILESTONE_RULES.some((r) => r.id === d.milestone), `${d.id} → ${d.milestone}`).toBe(true);
      for (const f of factsOf(d.auto, null)) expect(FACT_SOURCES.signals[f], `${d.id} reads ${f}`).toBeTruthy();
      for (const f of factsOf(d.tickable, null)) expect(FACT_SOURCES.signals[f], `${d.id} reads ${f}`).toBeTruthy();
    }
  });
});

describe('the brain needs as rules', () => {
  it('every reader has exactly one rule, and every rule is plain data naming what it reads', async () => {
    const { NEED_RULES, NEED_READERS } = await import('./needs');
    expect(NEED_RULES.map((r) => r.reader).sort()).toEqual([...NEED_READERS].sort());
    expect(JSON.parse(JSON.stringify(NEED_RULES))).toEqual(NEED_RULES);
    for (const r of NEED_RULES) {
      expect(r.reads.length, r.reader).toBeGreaterThan(0);
      if (r.capability) expect(r.capability, r.reader).toMatch(/^[a-z]+\.[a-z]+$/);
    }
  });

  it('every need the brain finds carries its rule, and takes its label, capability and place from it', async () => {
    const { NEED_RULES } = await import('./needs');
    const { projectNeeds } = await import('@/lib/brain/needs');
    const r = projectNeeds([], {
      cast: new Set(), locations: new Map(), elementsByScene: new Map(), shotsByScene: new Map(),
      budget: { lines: [{ id: 'l', category: 'Camera', label: 'Lenses', planned: 0 } as never], spend: [], hours: [], approved: false },
      signing: [{ status: 'pending', title: 'Release' }],
    } as never);
    expect(r.needs.length).toBeGreaterThan(0);
    for (const n of r.needs) {
      const rule = NEED_RULES.find((x) => x.reader === n.rule)!;
      expect(rule, n.id).toBeTruthy();
      expect(n.label).toBe(rule.label);
      expect(n.capability).toBe(rule.capability);
      if (rule.place) expect(n.place).toEqual(rule.place);
    }
  });

  it('a rule turned off never surfaces its need', async () => {
    const { NEED_RULES } = await import('./needs');
    const { projectNeeds } = await import('@/lib/brain/needs');
    const input = { cast: new Set(), locations: new Map(), elementsByScene: new Map(), shotsByScene: new Map(), signing: [{ status: 'pending', title: 'Release' }] } as never;
    expect(projectNeeds([], input).needs.some((n) => n.rule === 'paperwork.signing')).toBe(true);
    const rule = NEED_RULES.find((x) => x.reader === 'paperwork.signing')!;
    rule.off = true;
    try { expect(projectNeeds([], input).needs.some((n) => n.rule === 'paperwork.signing')).toBe(false); } finally { delete rule.off; }
  });
});
