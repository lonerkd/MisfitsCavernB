import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('@/lib/supabase/client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { getDirectorDay, getLookDay } from '@/lib/supabase/today';
import { listSceneChoices } from '@/lib/supabase/audio';
import { goneScene } from './index';

// A scene deleted from the script keeps its row (removed_at), and its shoot day: every read must say it does not want it.
const day = { shoot_days: { data: [{ day_number: 1, shoot_date: '2027-01-01' }] } };
const asksForLive = (f: ReturnType<typeof useFake>) => expect(f.argsOf('scenes', 'is')).toContainEqual(['removed_at', null]);

describe('scenes removed from the script', () => {
  it('leave the director’s next day', async () => {
    const f = useFake(day);
    await getDirectorDay('p', '2026-12-23');
    asksForLive(f);
  });
  it('leave the looks card', async () => {
    const f = useFake(day);
    await getLookDay('p', '2026-12-23');
    asksForLive(f);
  });
  it('leave the sound pickers', async () => {
    const f = useFake({ scenes: { data: [] } });
    await listSceneChoices('p');
    asksForLive(f);
  });
  it('leave an open tool, as an omitted one does', () => {
    expect(goneScene({ removed_at: '2026-12-23', omitted: false })).toBe(true);
    expect(goneScene({ removed_at: null, omitted: true })).toBe(true);
    expect(goneScene({ removed_at: null, omitted: false })).toBe(false);
  });
});
