import { randomUUID } from 'node:crypto';
import type { Locator } from '@playwright/test';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';

// The phone faults of the flaw sweep (BACKLOG 3.89), with a very long project title: nothing a person reads or presses may
// run past the right edge of a 390px screen, and a Studio card keeps its own padding.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const TITLE = `The Extraordinarily Long Working Title of a Film About a Lighthouse Keeper and Her Three Daughters ${TAG}`;

test.describe('Phone clipping (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  let admin: SupabaseClient;
  const owner = { id: '', email: `clip.${TAG}@journey.test` };
  let projectId = '';
  let jobId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `clip${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: TITLE, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    const scriptId = (await admin.from('scripts').insert({ title: 'Clip', content: 'INT. KITCHEN - DAY\n\nAction.\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    await admin.from('scenes').insert({ project_id: projectId, script_id: scriptId, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY', location: 'Kitchen' });
    const job = await admin.from('jobs').insert({ title: 'Gaffer', role: 'Gaffer', description: 'Two nights', project_id: projectId, created_by: owner.id, status: 'open' }).select('id').single();
    expect(job.error).toBeNull();
    jobId = job.data!.id;
    expect((await admin.from('portfolio_projects').insert({ user_id: owner.id, title: 'Clip piece' })).error).toBeNull();
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('jobs').delete().eq('id', jobId);
    await admin.from('projects').delete().eq('id', projectId);
    if (owner.id) await admin.auth.admin.deleteUser(owner.id);
  });

  const insideScreen = async (l: Locator) => {
    await l.scrollIntoViewIfNeeded();
    const box = (await l.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  };

  test('Studio cards, scene colours, Home and the job page stay inside the screen', async ({ page }) => {
    test.setTimeout(180_000);
    await signInAs(page, { email: owner.email, password: PASSWORD });

    await page.goto('/studio?tab=scenes');
    await chooseProject(page, projectId);
    const swatches = page.getByRole('group', { name: 'Scene colour' }).getByRole('button');
    await expect(swatches.first()).toBeVisible({ timeout: 30_000 });
    for (const s of await swatches.all()) await insideScreen(s);
    await page.screenshot({ path: 'test-results/clip-scenes.png' });

    await page.goto('/studio?tab=production&view=breakdown');
    const focus = page.getByTestId('breakdown-focus');
    await expect(focus).toBeVisible({ timeout: 30_000 });
    expect(await focus.evaluate((e) => parseFloat(getComputedStyle(e).paddingLeft))).toBeGreaterThan(8);
    await focus.screenshot({ path: 'test-results/clip-focus.png' });

    await page.goto('/');
    const open = page.getByRole('link', { name: `Open ${TITLE}` });
    await expect(open).toBeVisible({ timeout: 30_000 });
    await insideScreen(open);
    await page.screenshot({ path: 'test-results/clip-home.png' });

    await page.goto(`/jobs/${jobId}`);
    const close = page.getByText('Close the posting when I accept someone', { exact: true });
    await expect(close).toBeVisible({ timeout: 30_000 });
    await insideScreen(close);
    await page.screenshot({ path: 'test-results/clip-job.png' });

    await page.goto('/portfolio/manage');
    const link = page.getByLabel('Media link for Clip piece');
    await expect(link).toBeVisible({ timeout: 30_000 });
    for (const f of [link, page.getByLabel('Media title for Clip piece')]) {
      expect((await f.boundingBox())!.width).toBeGreaterThan(150);
      await insideScreen(f);
    }
    // The piece's title keeps its width; the buttons wrap under it (3.89).
    const head = page.getByTestId('portfolio-piece-head').first();
    expect((await head.locator('> div').first().boundingBox())!.width).toBeGreaterThan(180);
    for (const b of await head.getByRole('button').all()) await insideScreen(b);
    await page.screenshot({ path: 'test-results/clip-portfolio.png' });

    await page.goto('/jobs');
    await expect(page.getByText(TITLE).first()).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: 'test-results/clip-jobs.png' });
  });
});
