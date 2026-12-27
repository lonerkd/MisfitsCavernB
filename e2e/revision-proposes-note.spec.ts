import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// 3.51 slice 20: after a locked revision, Script revisions proposes the "Changes the plan" note for the scene it changed, writes it only when asked,
// and never tells anyone (the director sends it from the notebook). Opt-in: E2E_LOCAL_STACK=1.
const V1 = 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave at dawn.\n\nEXT. ROOF - DAY\n\nBEN\nNot me.\n';
const V2 = V1.replace('We leave at dawn.', 'We leave tonight.');

test.describe('A revision proposes a note (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the card names the changed scene, adds one draft note when asked, and tells no one', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'revnote' });
    const project = await stack.createProject(owner, { title: `Revision note ${stack.tag}`, status: 'production' });
    const script = (await stack.insert('scripts', { title: 'Harbor', content: V2, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: 0, scene_number: 1, title: 'x', heading: 'INT. HARBOR - NIGHT' });
    await stack.insert('scenes', { project_id: project.id, script_id: script, ordinal: 1, scene_number: 2, title: 'y', heading: 'EXT. ROOF - DAY' });
    expect((await stack.admin.from('script_revisions').insert([
      { script_id: script, color_index: 0, label: 'White Revision', snapshot: V1, created_by: owner.id, created_at: '2026-01-01T10:00:00Z' },
      { script_id: script, color_index: 1, label: 'Blue Revision', snapshot: V2, created_by: owner.id, created_at: '2026-01-02T10:00:00Z' },
    ])).error).toBeNull();

    await signInAs(page, owner);
    await page.goto('/studio?tab=production&view=revisions');
    await chooseProject(page, project.id, { timeout: 30_000 });
    const card = page.getByTestId('revision-proposal');
    await expect(card).toBeVisible({ timeout: 30_000 });
    await expect(card).toContainText('Blue revision: 1 scene changed');
    await expect(card).toContainText('Scene 1: INT. HARBOR - NIGHT');
    await expect(card).not.toContainText('ROOF');
    await card.getByRole('button', { name: /changes the plan/i }).click();
    await expect(card).toContainText('Already in the Director’s notebook', { timeout: 30_000 });

    const rec = (await stack.admin.from('production_records').select('data').eq('project_id', project.id).eq('kind', 'directorNotes')).data ?? [];
    expect(rec).toHaveLength(1);
    const d = rec[0].data as { change: boolean; notified_at: string | null; revision_id: string };
    expect(d.change).toBe(true);
    expect(d.notified_at).toBeNull();
    expect((await stack.admin.from('notifications').select('id').eq('user_id', owner.id)).data ?? []).toHaveLength(0);
    // A second visit offers no second copy.
    await page.reload();
    await expect(page.getByTestId('revision-proposal')).toContainText('Already in the Director’s notebook', { timeout: 30_000 });
  });
});
