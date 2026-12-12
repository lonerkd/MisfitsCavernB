import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Studio's six tabs (owner, 2026-12-10): Story holds scenes, breakdown and
// world canon; Library holds references, boards, pitch and promos. Every old
// address lands on its section and the address is rewritten to say so.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();

test.describe('Studio IA: six tabs (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let email: string;
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `ia.${Date.now()}@journey.test`;
    const data = await stack.createUser({ email, password: PASSWORD, username: `ia${Date.now().toString(36)}` });
    projectId = (await admin.from('projects').insert({ title: 'Six Tabs', creator_id: data.id, status: 'pre-production' }).select('id').single()).data!.id;
  });

  test('old tab addresses land on their section, and six tabs show', async ({ page }) => {
    await signInAs(page, { email, password: PASSWORD });
    await page.goto('/studio?tab=scenes');
    await chooseProject(page, projectId);

    // The Scenes tab is Story § Scenes now, and the address says so.
    await expect(page).toHaveURL(/tab=story&section=scenes/);
    await expect(page.getByRole('tab', { name: /Story/ }).first()).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /Scenes/ })).toHaveAttribute('aria-selected', 'true');

    // Six tabs, no Scenes/Pitch/Promos tabs of their own.
    const tabs = page.getByRole('tablist', { name: 'Studio sections' }).getByRole('tab');
    await expect(tabs).toHaveCount(6);

    // Pitch and promos are Library sections.
    await page.goto('/studio?tab=pitch');
    await expect(page).toHaveURL(/tab=library&section=pitch/);
    await expect(page.getByRole('tab', { name: /Pitch/ })).toHaveAttribute('aria-selected', 'true');
    // The pitch board editor lives here now; the old page redirects to it.
    await expect(page.getByRole('heading', { name: 'Pitch board' })).toBeVisible({ timeout: 30_000 });
    await page.goto(`/projects/${projectId}/pitch`);
    await expect(page).toHaveURL(new RegExp(`project=${projectId}&tab=library&section=pitch`));

    // Find is a Library section of its own, with an address.
    await page.goto('/studio?tab=library&section=find');
    await expect(page.getByRole('tab', { name: /Find/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('search', { name: 'Find references' })).toBeVisible();

    // Characters is its own Story section, a peer of Scenes and World.
    await page.goto('/studio?tab=story&section=characters');
    await expect(page).toHaveURL(/tab=story&section=characters/);
    await expect(page.getByRole('tab', { name: /Characters/ })).toHaveAttribute('aria-selected', 'true');
    // The Story landing keeps only the door to it, not the full bible.
    await page.getByRole('tab', { name: /^Story$/ }).last().click();
    await expect(page.getByRole('button', { name: /Characters/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('tab', { name: /Characters/ })).toHaveAttribute('aria-selected', 'true');

    await page.goto('/studio?tab=production&view=breakdown');
    await expect(page).toHaveURL(/tab=story&section=breakdown/);

    await page.goto('/studio?tab=library&view=boards');
    await expect(page).toHaveURL(/tab=library&section=boards/);
    await expect(page.getByRole('tab', { name: /Mood boards/ })).toHaveAttribute('aria-selected', 'true');
  });
});
