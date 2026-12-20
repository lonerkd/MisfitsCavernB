import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Phases v2 against a local stack: the suite suggests the phase the data
// says the project has reached; tools inside the editor arrive with their
// phase (or all at once, by choice); a tool's first visit gets one line.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Phases v2 (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId: string;
  let email: string;
  let shootId: string;
  let draftId: string;
  let scriptId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `phases.${TAG}@journey.test`;
    const data = await stack.createUser({ email, password: PASSWORD, username: `ph${TAG}` });
    userId = data.id;
    // In pre-production, with a shoot day that has already come.
    shootId = (await admin.from('projects').insert({ title: `Shoot ${TAG}`, creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('call_sheets').insert({ project_id: shootId, shoot_day: 1, shoot_date: '2020-01-06' });
    // In development: a script being written.
    draftId = (await admin.from('projects').insert({ title: `Draft ${TAG}`, creator_id: userId, status: 'concept' }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Draft', content: 'INT. ROOM - DAY\n\nA page.\n', project_id: draftId, created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().in('project_id', [shootId, draftId]);
    await admin.from('projects').delete().in('id', [shootId, draftId]);
  });

  const signIn = async (page: Page) => {
    await signInAs(page, { email: email, password: PASSWORD });
  };

  test('suggests the phase the shoot has reached; "not yet" is remembered', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page);
    await page.goto(`/projects/${shootId}`);
    const suggestion = page.getByRole('status').filter({ hasText: 'Looks like Production' });
    await expect(suggestion).toContainText('your first shoot day has passed', { timeout: 20_000 });
    await expect(suggestion.getByRole('button', { name: /Move to Production/ })).toBeVisible();
    await suggestion.getByRole('button', { name: 'Not yet' }).click();
    await expect(suggestion).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Pre-Production', level: 2, exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Looks like Production' })).toHaveCount(0);
  });

  test('the hub names the lifecycle stage and the one next press', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page);
    await page.goto(`/projects/${draftId}`);
    // A script with no beats/characters/references: Writing, next press is
    // the first undone ladder milestone, whole card is the link.
    await expect(page.getByText(/Next press · Writing/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('link', { name: /^Next press · .*Writing/ })).toBeVisible();
    // §6.4 one timeline: PhasePanel's spine words (Write · Writing …) are
    // the only timeline; no ring/rail abbreviations beside them.
    await expect(page.getByRole('list', { name: 'Project timeline' })).toBeVisible();
    // The timeline names the band and, when they differ, the stage inside it: "Write · Writing", read as "Write, Writing: …, current".
    await expect(page.getByRole('list', { name: 'Project timeline' }).getByRole('button', { name: /^Write, Writing: .*current/ })).toBeVisible();
    await expect(page.getByText(/Story · started/)).toBeVisible();
    // Run D D7: one voice — never both the guide card and the lifecycle card.
    await expect(page.getByTestId('next-card')).toHaveCount(0);
  });

  test('a tool’s first visit gets one line, once', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page);
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, shootId);
    const intro = page.getByRole('complementary', { name: 'New: Schedule & call sheets' });
    await expect(intro).toContainText('Schedule & call sheets', { timeout: 20_000 });
    await intro.getByRole('button', { name: /Got it/ }).click();
    await expect(intro).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name: /^All tools/ }).click();
    // The tool stays open in Prep's own rail (the Studio's seven sections, 3.75); the plan views strip names it too.
    await expect(page.getByRole('navigation', { name: 'Prep tools' }).getByRole('tab', { name: 'Schedule' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('complementary', { name: 'New: Schedule & call sheets' })).toHaveCount(0);
  });

  test('the editor keeps revisions and the breakdown for later — or shows everything, by choice', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Characters', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'More editor actions' }).click();
    await expect(page.getByRole('menuitem', { name: /Lock revision/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Toggle revision mode' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Breakdown', exact: true })).toHaveCount(0);

    await page.goto('/settings');
    await page.getByRole('switch', { name: 'Show every tool' }).click({ timeout: 20_000 });
    await expect.poll(async () => (await admin.from('profiles').select('ui_prefs').eq('id', userId).single()).data?.ui_prefs?.show_all_tools).toBe(true);

    await page.goto(`/editor?view=write&script=${scriptId}`);
    await page.getByRole('button', { name: 'More editor actions' }).click();
    await expect(page.getByRole('menuitem', { name: /Lock revision/ })).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Breakdown', exact: true })).toBeVisible();
  });
});
