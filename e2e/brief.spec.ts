import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The project brief against a local stack: answer it as choices on the
// project page; the analysis names what the project needs (roles with a
// prefilled job post, the script against its target length); the Lounge
// offers the channels the phase calls for. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = [
  'EXT. FOREST - NIGHT', '', 'MAYA runs through the trees. Something follows.', '',
  'MAYA', 'Who’s there?', '',
  'INT. CABIN - NIGHT', '', 'She bolts the door.', '',
].join('\n');

test.describe('Project brief (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId: string;
  let email: string;
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `brief.${TAG}@journey.test`;
    const data = await stack.createUser({ email, password: PASSWORD, username: `brief${TAG}` });
    userId = data.id;
    projectId = (await admin.from('projects').insert({ title: `Cabin ${TAG}`, creator_id: userId, status: 'pre-production', project_type: 'Short Film' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Cabin', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  // Project OS slice 1: the phase panel, the Brief and the brain read one project_state, not their own copies.
  test('the project page reads the project once: one state request, not a progress, a context and a brief request each', async ({ page }) => {
    await signInAs(page, { email: email, password: PASSWORD });
    const seen: string[] = [];
    page.on('request', (r) => {
      const m = r.url().match(/\/(rpc\/project_state|rpc\/project_progress|rpc\/project_context|rest\/v1\/project_brief)\b/);
      if (m) seen.push(m[1]);
    });
    // The brief sits folded inside the Path panel; its address opens it.
    await page.goto(`/projects/${projectId}#brief`);
    await expect(page.getByRole('region', { name: 'About this project' })).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState('networkidle');
    const count = (k: string) => seen.filter((x) => x === k).length;
    expect(count('rpc/project_state')).toBeGreaterThanOrEqual(1);
    expect(count('rpc/project_state')).toBeLessThanOrEqual(2);
    expect(count('rpc/project_progress')).toBe(0);
    expect(count('rpc/project_context')).toBe(0);
    expect(count('rest/v1/project_brief')).toBe(0);
  });

  test('answer the brief; it names what the project needs and prefills the job', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: email, password: PASSWORD });

    // The brief is the Path's setup, folded under the Next card: its toggle shows how much is answered and opens it.
    await page.goto(`/projects/${projectId}`);
    const shaping = page.getByRole('region', { name: 'The Path' }).getByRole('button', { name: /^Shaping this project · \d+ of \d+ answered/ });
    await expect(shaping).toHaveAttribute('aria-expanded', 'false', { timeout: 20_000 });
    await shaping.click();
    await expect(shaping).toHaveAttribute('aria-expanded', 'true');
    const brief = page.getByRole('region', { name: 'About this project' });
    await expect(brief).toBeVisible({ timeout: 20_000 });

    // The brief opens as a summary of what is known; the tabbed form is behind "Answer them all now".
    await brief.getByRole('button', { name: 'Answer them all now' }).click();

    // Development: genre and a target length.
    await brief.getByRole('tab', { name: /^Development/ }).click();
    await brief.getByRole('group', { name: 'Genre' }).getByRole('button', { name: 'Horror' }).click();
    await expect(brief.getByRole('paragraph').filter({ hasText: /^Horror/ }).first()).toBeVisible({ timeout: 10_000 }); // the summary line under the title
    const length = brief.getByLabel('Target length');
    await length.fill('1');
    await length.press('Enter');
    await expect.poll(async () => (await admin.from('project_brief').select('value').eq('project_id', projectId).eq('question', 'target_runtime').maybeSingle()).data?.value).toBe(1);

    // ScriptOS read the night exteriors out of the screenplay — counted in
    // before anyone ticks the box, and one click adds them to the brief.
    const moves = brief.getByRole('list', { name: 'Next moves' });
    await expect(moves.getByText(/^From the script: night exteriors \(scene 1\)/)).toBeVisible({ timeout: 10_000 });
    await expect(moves.getByText(/^Roles this project needs: .*Gaffer/)).toBeVisible();
    await brief.getByRole('tab', { name: /^Pre-Production/ }).click();
    await expect(brief.getByRole('group', { name: 'Anything special on set?' }).getByRole('button', { name: /Night exteriors/ })).toHaveAttribute('title', /In the script: scene 1/);
    await moves.getByRole('button', { name: 'Add Night exteriors to the brief' }).click();
    await expect.poll(async () => (await admin.from('project_brief').select('value').eq('project_id', projectId).eq('question', 'needs').maybeSingle()).data?.value).toEqual(['night']);

    // What it needs: the roles, from the choices.
    await expect(moves.getByText(/^Roles this project needs: .*Gaffer/)).toBeVisible({ timeout: 10_000 });
    await expect(moves.getByText(/Because of .*Horror/)).toBeVisible();

    // A role's job post arrives written from the project.
    await moves.getByRole('link', { name: 'Post a job for a Gaffer' }).click();
    await page.waitForURL(/\/jobs\?/);
    await expect(page.locator('input[value^="Gaffer — Cabin"]')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('textarea')).toHaveValue(/Why we need a gaffer: Night exteriors\./);
    await expect(page.locator('textarea')).toHaveValue(/Short Film — Horror/);
  });

  test('the Lounge offers the channels this phase calls for', async ({ page }) => {
    test.setTimeout(120_000);
    await signInAs(page, { email: email, password: PASSWORD });

    await page.goto('/lounge');
    const suggested = page.getByRole('group', { name: 'Suggested channels' });
    await expect(suggested).toBeVisible({ timeout: 20_000 });
    await expect(suggested.getByRole('button', { name: '#legal Owners, add this channel' })).toBeVisible();
    await expect(suggested.getByRole('button', { name: /#dailies/ })).toHaveCount(0); // that's for the shoot
    await suggested.getByRole('button', { name: '#legal Owners, add this channel' }).click();
    await expect(page.getByRole('button', { name: 'legal', exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(suggested.getByRole('button', { name: '#legal Owners, add this channel' })).toHaveCount(0);
    await expect.poll(async () => (await admin.from('channels').select('audience, type').eq('project_id', projectId).eq('name', 'legal').maybeSingle()).data)
      .toEqual({ audience: 'owners', type: 'text' });
  });
});
