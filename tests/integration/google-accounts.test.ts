import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';

// A person's Google connection. Who it is (google_accounts) is readable by its owner alone and written only by the
// server; the sealed tokens (google_tokens) are reachable by no signed-in person at all, the owner included.
let cast: Cast;

beforeAll(async () => {
  cast = await createCast();
  const admin = adminClient();
  const a = await admin.from('google_accounts').insert({ user_id: cast.sam.id, google_email: 'sam@example.test', scopes: ['openid', 'email'] });
  const t = await admin.from('google_tokens').insert({ user_id: cast.sam.id, refresh_token: 'v1.sealed.value.here' });
  if (a.error || t.error) throw a.error ?? t.error;
});

afterAll(async () => {
  await destroyCast(cast);
});

describe('google_accounts', () => {
  it('the owner reads their own connection', async () => {
    const { data, error } = await cast.sam.client.from('google_accounts').select('google_email, scopes');
    expect(error).toBeNull();
    expect(data).toEqual([{ google_email: 'sam@example.test', scopes: ['openid', 'email'] }]);
  });

  it('crew and outsiders see nothing', async () => {
    for (const who of [cast.jordan, cast.riley]) {
      const { data } = await who.client.from('google_accounts').select('user_id');
      expect(data ?? []).toEqual([]);
    }
    const { data } = await anonClient().from('google_accounts').select('user_id');
    expect(data ?? []).toEqual([]);
  });

  it('no signed-in person writes it, the owner included', async () => {
    const ins = await cast.jordan.client.from('google_accounts').insert({ user_id: cast.jordan.id, google_email: 'j@example.test' });
    expect(ins.error).not.toBeNull();
    await cast.sam.client.from('google_accounts').update({ google_email: 'other@example.test' }).eq('user_id', cast.sam.id);
    await cast.sam.client.from('google_accounts').delete().eq('user_id', cast.sam.id);
    const { data } = await adminClient().from('google_accounts').select('google_email').eq('user_id', cast.sam.id).single();
    expect(data?.google_email).toBe('sam@example.test');
  });
});

describe('google_tokens', () => {
  it('nobody signed in reads or writes it, the owner included', async () => {
    for (const who of [cast.sam, cast.jordan, cast.riley]) {
      const { data } = await who.client.from('google_tokens').select('user_id');
      expect(data ?? []).toEqual([]);
    }
    const ins = await cast.riley.client.from('google_tokens').insert({ user_id: cast.riley.id, refresh_token: 'x' });
    expect(ins.error).not.toBeNull();
    await cast.sam.client.from('google_tokens').update({ refresh_token: 'swapped' }).eq('user_id', cast.sam.id);
    await cast.sam.client.from('google_tokens').delete().eq('user_id', cast.sam.id);
    const { data } = await adminClient().from('google_tokens').select('refresh_token').eq('user_id', cast.sam.id).single();
    expect(data?.refresh_token).toBe('v1.sealed.value.here');
  });

  it('goes with the account when the person is deleted', async () => {
    const admin = adminClient();
    const { data: made, error } = await admin.auth.admin.createUser({ email: `google-gone-${Date.now()}@example.test`, password: 'Pw-123456789!', email_confirm: true });
    if (error) throw error;
    const id = made.user!.id;
    await admin.from('google_accounts').insert({ user_id: id, google_email: 'gone@example.test' });
    await admin.from('google_tokens').insert({ user_id: id, refresh_token: 'x' });
    await admin.auth.admin.deleteUser(id);
    const a = await admin.from('google_accounts').select('user_id').eq('user_id', id);
    const t = await admin.from('google_tokens').select('user_id').eq('user_id', id);
    expect(a.data ?? []).toEqual([]);
    expect(t.data ?? []).toEqual([]);
  });
});
