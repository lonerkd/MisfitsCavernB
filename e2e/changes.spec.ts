import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Changes page (BACKLOG 3.88, slice 3): the owner sees a change as a sentence, a new scene and two quick edits of
// it read as one line, and a crew member who does not shape the project gets the not-found state. Seeded throwaway accounts only.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe.serial('Changes (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let owner: { id: string; email: string; password: string; username: string };
  let viewer: { id: string; email: string; password: string; username: string };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner = await stack.createUser({ label: 'chgo' });
    viewer = await stack.createUser({ label: 'chgv' });
    projectId = (await admin.from('projects').insert({ title: `Changes ${owner.username}`, creator_id: owner.id }).select('id').single()).data!.id;
    expect((await admin.from('project_crew').insert({ project_id: projectId, user_id: viewer.id, role: 'viewer', status: 'confirmed' })).error).toBeNull();
    // The edits are the owner's own, through their own session, so the log names them.
    const sam = stack.anonClient();
    expect((await sam.auth.signInWithPassword({ email: owner.email, password: owner.password })).error).toBeNull();
    const scene = await sam.from('scenes').insert({ project_id: projectId, scene_number: 12, title: 'KITCHEN', heading: 'INT. KITCHEN - NIGHT' }).select('id').single();
    expect(scene.error).toBeNull();
    for (const heading of ['INT. HALL - NIGHT', 'INT. HALL - DAY']) {
      expect((await sam.from('scenes').update({ heading }).eq('id', scene.data!.id)).error).toBeNull();
    }
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
    for (const p of [owner, viewer]) if (p?.id) await admin.auth.admin.deleteUser(p.id);
  });

  test('the owner reads the changes as sentences, quick edits as one line', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, owner);
    await page.goto(`/projects/${projectId}/changes`);
    await expect(page.getByRole('heading', { name: 'Changes', level: 1 })).toBeVisible();
    const lines = page.getByRole('listitem').filter({ hasText: owner.username });
    // The insert and the two heading edits within a minute fold into one line that reads as added, under the live label.
    await expect(lines.filter({ hasText: /added 12\. INT\. HALL - DAY/ })).toHaveCount(1);
    await expect(lines.filter({ hasText: /12\. INT\. HALL - DAY/ })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Today', level: 2 })).toBeVisible();
    // What the page shows, printed into the run's log so a session that cannot open the report can read it.
    console.log(`changes page (1280 px):\n${await page.locator('main').ariaSnapshot()}`);
    // On a phone the page fits its width: no sideways scroll.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('heading', { name: 'Changes', level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('a viewer gets the not-found state', async ({ page }) => {
    await signInAs(page, viewer);
    await page.goto(`/projects/${projectId}/changes`);
    await expect(page.getByText('Nothing was found here')).toBeVisible();
  });
});
