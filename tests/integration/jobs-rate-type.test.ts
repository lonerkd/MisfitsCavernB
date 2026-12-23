import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, adminClient, type Cast } from './support/personas';

// Jobs J2, step 1: a posting's rate gains its unit. The jobs_rate_type_check
// constraint now allows 'daily' alongside 'hourly' and 'fixed' (migration
// 20261203000100); anything else is still refused. A rate unit is not access
// control, so this pins the constraint itself, posting as Sam throughout.
let cast: Cast;
const jobIds: string[] = [];

const post = async (rateType?: string) =>
  cast.sam.client.from('jobs').insert({
    title: 'Day-rate gig', role: 'Gaffer', created_by: cast.sam.id, status: 'open', rate: 300,
    ...(rateType !== undefined ? { rate_type: rateType } : {}),
  }).select('id, rate_type').single();

beforeAll(async () => {
  cast = await createCast();
});
afterAll(async () => {
  if (jobIds.length) await adminClient().from('jobs').delete().in('id', jobIds);
  await destroyCast(cast);
});

describe('jobs rate_type', () => {
  it('a day rate can be posted and reads back as daily', async () => {
    const { data, error } = await post('daily');
    expect(error).toBeNull();
    expect(data?.rate_type).toBe('daily');
    if (data) jobIds.push(data.id);
  });

  it('the units that already existed still post (hourly, fixed)', async () => {
    for (const unit of ['hourly', 'fixed']) {
      const { data, error } = await post(unit);
      expect(error).toBeNull();
      expect(data?.rate_type).toBe(unit);
      if (data) jobIds.push(data.id);
    }
  });

  it('a posting with no unit still defaults to hourly', async () => {
    const { data, error } = await post();
    expect(error).toBeNull();
    expect(data?.rate_type).toBe('hourly');
    if (data) jobIds.push(data.id);
  });

  it('a unit the board does not speak is refused, and no row lands', async () => {
    const { data, error } = await post('weekly');
    expect(error).not.toBeNull();
    expect(error?.code).toBe('23514'); // check_violation
    expect(data).toBeNull();
    const { data: rows } = await adminClient().from('jobs').select('id').eq('created_by', cast.sam.id).eq('rate_type', 'weekly');
    expect(rows ?? []).toEqual([]);
  });

  it('an existing posting can be re-rated to a day rate, but not to a made-up unit', async () => {
    const { data: job, error: postError } = await post('hourly');
    expect(postError).toBeNull();
    if (job) jobIds.push(job.id);
    const ok = await cast.sam.client.from('jobs').update({ rate_type: 'daily' }).eq('id', job!.id);
    expect(ok.error).toBeNull();
    const bad = await cast.sam.client.from('jobs').update({ rate_type: 'monthly' }).eq('id', job!.id);
    expect(bad.error).not.toBeNull();
    const after = await adminClient().from('jobs').select('rate_type').eq('id', job!.id).single();
    expect(after.data?.rate_type).toBe('daily');
  });
});
