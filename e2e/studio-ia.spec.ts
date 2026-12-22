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

  test('old tab addresses land on their section, and the seven sections and the Office show', async ({ page }) => {
    await signInAs(page, { email, password: PASSWORD });
    await page.goto('/studio?tab=scenes');
    await chooseProject(page, projectId);

    // The Scenes tab is Story § Scenes now, and the address says so.
    await expect(page).toHaveURL(/tab=story&section=scenes/);
    await expect(page.getByRole('tab', { name: /^Write/ }).first()).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /Scenes/ })).toHaveAttribute('aria-selected', 'true');

    // Seven sections and the Office drawer (owner, 2026-12-12), no Scenes/Pitch/Promos tabs of their own.
    const tabs = page.getByRole('tablist', { name: 'Studio sections' }).getByRole('tab');
    // Each tab leads with its name; a tab may carry its stage marker after it (Prep's "● 0/12", one timeline #1188) or a
    // hidden "(opens in …)" for a phase not reached yet.
    await expect(tabs).toHaveText(['Home', 'Write', 'Library', 'Prep', 'Shoot', 'Post', 'Release', 'Office'].map((n) => new RegExp(`^\\s*${n}(?![a-z])`)));
    // Each rail item is a real link to its path address (3.75 item 3b), and still looks like the tab it was.
    const prep = tabs.filter({ hasText: /^\s*Prep/ });
    await expect(prep).toHaveAttribute('href', new RegExp(`^/studio/prep\\?project=${projectId}$`));
    expect(await prep.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none');
    // Where you are, in words: Studio › Write › Scenes.
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText(/Studio.*Write.*Scenes/);

    // Pitch is a Library section; promos open in Release.
    await page.goto('/studio?tab=promos');
    await expect(page).toHaveURL(/tab=library&section=promos/);
    await expect(page.getByRole('tab', { name: /^Release/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /^Promos/ })).toHaveAttribute('aria-selected', 'true');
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
    // Find starts from the script: the brief panel leads, whatever state the script is in.
    await expect(page.getByText('From your script', { exact: true })).toBeVisible();
    // One surface: References leads with the same panel, in the same words.
    await page.goto('/studio?tab=library');
    await expect(page.getByText('From your script', { exact: true })).toBeVisible({ timeout: 30_000 });

    // The print suite hub lives in the Office drawer, grouped by the work.
    await page.goto('/studio?tab=production&section=print');
    await expect(page.getByRole('heading', { name: 'Print suite' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('ScriptOS — prints in place')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open the budget' })).toBeVisible();

    // Characters is its own Story section, a peer of Scenes and World.
    await page.goto('/studio?tab=story&section=characters');
    await expect(page).toHaveURL(/tab=story&section=characters/);
    await expect(page.getByRole('tab', { name: /Characters/ })).toHaveAttribute('aria-selected', 'true');
    // The Story landing keeps only the door to it, not the full bible.
    await page.getByRole('tab', { name: /^Story$/ }).last().click();
    await expect(page.getByRole('button', { name: /Characters/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('tab', { name: /Characters/ })).toHaveAttribute('aria-selected', 'true');

    // The breakdown is Prep's first tool again; a link from when it was a Story section lands there.
    await page.goto('/studio?tab=story&section=breakdown');
    await expect(page).toHaveURL(/tab=production&view=breakdown/);
    await expect(page.getByRole('tab', { name: /^Prep/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /^Breakdown/ })).toHaveAttribute('aria-selected', 'true');

    await page.goto('/studio?tab=library&view=boards');
    await expect(page).toHaveURL(/tab=library&section=boards/);
    await expect(page.getByRole('tab', { name: /Mood boards/ })).toHaveAttribute('aria-selected', 'true');
  });
});
