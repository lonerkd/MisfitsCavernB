import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('./client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { applyToJob, closeJob, createJob, postJob, rateLabel, rateTypeOf, type NewPosting } from './jobs';

describe('applyToJob', () => {
  it('sends the application with the trimmed note', async () => {
    const f = useFake({ job_applications: { error: null } });
    await expect(applyToJob('j1', 'u1', '  I would love to read.  ')).resolves.toBe('sent');
    expect(f.argsOf('job_applications', 'insert')).toEqual([
      [{ job_id: 'j1', applicant_id: 'u1', cover_note: 'I would love to read.' }],
    ]);
  });

  it.each(['', '   \n '])('stores a blank note (%j) as null', async (note) => {
    const f = useFake({ job_applications: { error: null } });
    await applyToJob('j1', 'u1', note);
    expect(f.argsOf('job_applications', 'insert')[0]).toEqual([{ job_id: 'j1', applicant_id: 'u1', cover_note: null }]);
  });

  it("answers 'duplicate' when the job + applicant key is already taken", async () => {
    useFake({ job_applications: { error: { message: 'duplicate key value', code: '23505' } as { message: string } } });
    await expect(applyToJob('j1', 'u1', 'again')).resolves.toBe('duplicate');
  });

  it('throws any other error as it came', async () => {
    const boom = { message: 'row-level security', code: '42501' };
    useFake({ job_applications: { error: boom } });
    await expect(applyToJob('j1', 'u1', '')).rejects.toBe(boom);
  });
});

const posting = (over: Partial<NewPosting> = {}): NewPosting => ({
  title: 'Composer: Cinder Court soundtrack',
  role: 'Composer',
  description: '',
  rate: 2800,
  projectId: 'p1',
  character: null,
  userId: 'u1',
  ...over,
});

describe('postJob (J2: the rate gains its unit)', () => {
  it('carries the chosen unit into the row', async () => {
    const f = useFake({ jobs: { data: { id: 'j9' }, error: null } });
    await expect(postJob(posting({ rate: 500, rateType: 'daily' }))).resolves.toBe('j9');
    expect(f.argsOf('jobs', 'insert')).toEqual([
      [expect.objectContaining({ rate: 500, rate_type: 'daily' })],
    ]);
  });

  it('a flat fee posts as fixed', async () => {
    const f = useFake({ jobs: { data: { id: 'j9' }, error: null } });
    await postJob(posting({ rateType: 'fixed' }));
    expect(f.argsOf('jobs', 'insert')).toEqual([
      [expect.objectContaining({ rate: 2800, rate_type: 'fixed' })],
    ]);
  });

  it('defaults to hourly when no unit is chosen, matching the column default', async () => {
    const f = useFake({ jobs: { data: { id: 'j9' }, error: null } });
    await postJob(posting());
    expect(f.argsOf('jobs', 'insert')).toEqual([
      [expect.objectContaining({ rate_type: 'hourly' })],
    ]);
  });
});

describe('createJob (J2)', () => {
  it('carries the unit when one is given', async () => {
    const f = useFake({ jobs: { data: { id: 'j7' }, error: null } });
    await createJob('p1', 'u1', 'Gaffer', 'Lighting', '', 400, undefined, 'daily');
    expect(f.argsOf('jobs', 'insert')).toEqual([
      [expect.objectContaining({ rate: 400, rate_type: 'daily' })],
    ]);
  });

  it('defaults to hourly when unset', async () => {
    const f = useFake({ jobs: { data: { id: 'j8' }, error: null } });
    await createJob('p1', 'u1', 'Gaffer', 'Lighting', '', 60);
    expect(f.argsOf('jobs', 'insert')).toEqual([
      [expect.objectContaining({ rate: 60, rate_type: 'hourly' })],
    ]);
  });
});

describe('rateTypeOf / rateLabel (J2)', () => {
  it('reads the stored unit', () => {
    expect(rateTypeOf({ rate_type: 'daily' })).toBe('daily');
    expect(rateTypeOf({ rate_type: 'fixed' })).toBe('fixed');
    expect(rateTypeOf({ rate_type: 'hourly' })).toBe('hourly');
  });

  it('missing or unknown units read as hourly — the rate renders as it was posted', () => {
    expect(rateTypeOf({})).toBe('hourly');
    expect(rateTypeOf({ rate_type: null })).toBe('hourly');
    expect(rateTypeOf({ rate_type: 'weekly' })).toBe('hourly');
  });

  it('labels each unit truthfully', () => {
    expect(rateLabel(2800, 'hourly')).toBe('2800/hr');
    expect(rateLabel(500, 'daily')).toBe('500/day');
    expect(rateLabel(2800, 'fixed')).toBe('2800 flat');
    expect(rateLabel(2800)).toBe('2800/hr');
  });
});

describe('closeJob', () => {
  it('sets the posting to closed, by id only', async () => {
    const f = useFake({ jobs: { error: null } });
    await expect(closeJob('j9')).resolves.toBeUndefined();
    expect(f.argsOf('jobs', 'update')).toEqual([[{ status: 'closed' }]]);
    expect(f.argsOf('jobs', 'eq')).toEqual([['id', 'j9']]);
  });

  it('throws when the database refuses', async () => {
    const boom = { message: 'permission denied' };
    useFake({ jobs: { error: boom } });
    await expect(closeJob('j9')).rejects.toBe(boom);
  });

  it('does not write an audit entry itself (the admin RPC does, covered by tests/integration/admin-close-job.test.ts)', async () => {
    const f = useFake({ jobs: { error: null } });
    await closeJob('j9');
    expect(f.calls.map((c) => c.table)).toEqual(['jobs', 'jobs']);
  });
});
