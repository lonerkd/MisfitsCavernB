import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// my_latest_script_preview (migration 20261219070000): Home's live preview reads the title and the first 4,000 characters of
// the script the caller edited last, never the whole row, and only through the caller's own RLS on scripts.
let cast: Cast;
let projectId: string;
let scriptId: string;
const content = 'INT. HALL - NIGHT\n\n' + 'A long line of action. '.repeat(500);

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Preview'));
  scriptId = await createScript(cast, projectId, content);
});
afterAll(async () => { await destroyCast(cast); });

describe('my_latest_script_preview', () => {
  it('gives the owner the title and the first 4,000 characters', async () => {
    const { data, error } = await cast.sam.client.rpc('my_latest_script_preview');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].title).toBe('Shooting Script');
    expect(data![0].head).toBe(content.slice(0, 4000));
  });

  it('gives an outsider who edited nothing an empty answer', async () => {
    const { data, error } = await cast.riley.client.rpc('my_latest_script_preview');
    expect(error).toBeNull();
    expect(data ?? []).toEqual([]);
  });

  it('is refused to a visitor who is not signed in', async () => {
    const { error } = await anonClient().rpc('my_latest_script_preview');
    expect(error).not.toBeNull();
  });

  it('shows crew the script they edited only while they can still open it', async () => {
    // Setup only: Jordan as the last editor of Sam's script.
    const set = await adminClient().from('scripts').update({ last_edited_by: cast.jordan.id }).eq('id', scriptId);
    expect(set.error).toBeNull();
    const before = await cast.jordan.client.rpc('my_latest_script_preview');
    expect(before.data?.[0]?.title).toBe('Shooting Script');
    const removed = await cast.sam.client.from('project_crew').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect(removed.error).toBeNull();
    const after = await cast.jordan.client.rpc('my_latest_script_preview');
    expect(after.error).toBeNull();
    expect(after.data ?? []).toEqual([]);
  });
});
