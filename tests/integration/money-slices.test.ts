import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, createPersona, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Money slices 2 and 4 (migration 20261203000200) as personas. Day rates live on the crew row with a crafts-level default;
// a labour line is a budget line kind whose factors the database checks; a project's currency defaults to CAD and a line in
// another currency stores the fx rate it was written at; tax profiles are a catalogue anyone signed in reads and only an
// admin writes (the budget_templates pattern). Sam owns the project and holds budget.write; Riley is an outsider.
let cast: Cast;
let admin: Persona;
let projectId: string;
const PROFILE = 'Test tax profile';

beforeAll(async () => {
  cast = await createCast();
  admin = await createPersona('admin');
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', admin.id);
  ({ projectId } = await createCrewedProject(cast, 'Money slices'));
});
afterAll(async () => {
  await adminClient().from('tax_profiles').delete().eq('name', PROFILE);
  await destroyCast({ ...cast, admin });
});

describe('day rates (slice 2)', () => {
  it('start unset on the crew row and on the craft, and refuse a negative', async () => {
    const crew = (await cast.sam.client.from('project_crew').select('day_rate').eq('project_id', projectId).eq('user_id', cast.jordan.id).single()).data!;
    expect(crew.day_rate).toBeNull();
    const craft = (await cast.sam.client.from('crafts').select('default_day_rate').limit(1).single()).data!;
    expect(craft.default_day_rate).toBeNull();
    expect((await adminClient().from('project_crew').update({ day_rate: -1 }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).not.toBeNull();
    const set = await adminClient().from('project_crew').update({ day_rate: 250 }).eq('project_id', projectId).eq('user_id', cast.jordan.id).select('day_rate').single();
    expect(set.error).toBeNull();
    expect(Number(set.data!.day_rate)).toBe(250);
  });
});

describe('labour lines (slice 2)', () => {
  it('a labour line carries its factors and the database derives its amount; a labour line without them, and a per diem without its own, are refused', async () => {
    const ok = await cast.sam.client.from('budget_items')
      .insert({ project_id: projectId, category: 'Labour · Jordan', kind: 'labour', lab_days: 6, lab_rate: 250, lab_person: 'Jordan', amount: 999 })
      .select('id, amount').single();
    expect(ok.error).toBeNull();
    expect(Number(ok.data!.amount)).toBe(1500);
    const raised = await cast.sam.client.from('budget_items')
      .update({ lab_days: 7 }).eq('id', ok.data!.id)
      .select('amount').single();
    expect(raised.error).toBeNull();
    expect(Number(raised.data!.amount)).toBe(1750);
    expect((await cast.sam.client.from('budget_items')
      .insert({ project_id: projectId, category: 'Labour · Nobody', kind: 'labour', lab_days: 3, amount: 0 })).error).not.toBeNull();
    expect((await cast.sam.client.from('budget_items')
      .insert({ project_id: projectId, category: 'Bad per diem', kind: 'per_diem', amount: 0 })).error).not.toBeNull();
    // A plain line is untouched by the new checks, and an outsider writes nothing.
    expect((await cast.sam.client.from('budget_items')
      .insert({ project_id: projectId, category: 'Plain', amount: 10 })).error).toBeNull();
    expect((await cast.riley.client.from('budget_items')
      .insert({ project_id: projectId, category: 'Labour · Riley', kind: 'labour', lab_days: 1, lab_rate: 1, amount: 1 })).error).not.toBeNull();
  });
});

describe('currencies (slice 4)', () => {
  it('a project starts in CAD, the owner can set a real code, and a two-letter code is refused', async () => {
    const before = (await cast.sam.client.from('projects').select('currency').eq('id', projectId).single()).data!;
    expect(before.currency).toBe('CAD');
    expect((await cast.sam.client.from('projects').update({ currency: 'US' }).eq('id', projectId)).error).not.toBeNull();
    const set = await cast.sam.client.from('projects').update({ currency: 'USD' }).eq('id', projectId).select('currency').single();
    expect(set.error).toBeNull();
    expect(set.data!.currency).toBe('USD');
    await cast.sam.client.from('projects').update({ currency: 'CAD' }).eq('id', projectId);
  });

  it('a line stores the fx rate it was written at; a zero or negative rate is refused', async () => {
    const ok = await cast.sam.client.from('budget_items')
      .insert({ project_id: projectId, category: 'US rental', amount: 100, currency: 'USD', fx_rate: 1.36 })
      .select('currency, fx_rate').single();
    expect(ok.error).toBeNull();
    expect(ok.data!.currency).toBe('USD');
    expect(Number(ok.data!.fx_rate)).toBe(1.36);
    expect((await cast.sam.client.from('budget_items')
      .insert({ project_id: projectId, category: 'Bad rate', amount: 1, currency: 'USD', fx_rate: 0 })).error).not.toBeNull();
  });
});

describe('tax profiles (slice 4)', () => {
  it('ships GST for Alberta and the Alberta credit on labour', async () => {
    const { data } = await cast.riley.client.from('tax_profiles').select('name, kind, basis, percent').order('name');
    const gst = data!.find((p) => p.name === 'GST (Alberta)')!;
    expect(gst.kind).toBe('tax');
    expect(gst.basis).toBe('all_lines');
    expect(Number(gst.percent)).toBe(5);
    const credit = data!.find((p) => p.name === 'Alberta film & TV tax credit')!;
    expect(credit.kind).toBe('credit');
    expect(credit.basis).toBe('labour');
    expect(Number(credit.percent)).toBe(22);
  });

  it('is read by anyone signed in, written only by an admin', async () => {
    expect((await cast.sam.client.from('tax_profiles')
      .insert({ name: PROFILE, jurisdiction: 'CA-AB', kind: 'tax', basis: 'all_lines', percent: 5 })).error).not.toBeNull();
    expect((await admin.client.from('tax_profiles')
      .insert({ name: PROFILE, jurisdiction: 'CA-AB', kind: 'tax', basis: 'all_lines', percent: 5 })).error).toBeNull();
    await cast.sam.client.from('tax_profiles').update({ percent: 99 }).eq('name', PROFILE);
    const row = (await cast.jordan.client.from('tax_profiles').select('percent').eq('name', PROFILE).single()).data;
    expect(Number(row?.percent)).toBe(5);
    // A profile that is neither tax nor credit is refused.
    expect((await admin.client.from('tax_profiles')
      .insert({ name: 'Bad kind', jurisdiction: 'CA-AB', kind: 'rebate', basis: 'all_lines', percent: 5 })).error).not.toBeNull();
  });
});
