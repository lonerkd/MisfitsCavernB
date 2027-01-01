import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Guides in a real browser against a local stack: the owner answers how they
// work and gets the short-film walkthrough (steps that tick themselves, a
// step ticked by hand, another guide picked, the depth turned down, the guide
// put away and back); an actor on the crew gets the crew guide for their
// craft. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function axeViolations(page: Page): Promise<string[]> {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
    .map((a) => a.finished.catch(() => undefined))));
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run('#guide', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 140)} ${n.any?.[0]?.message ?? ''}`).join(' | ')}`);
  });
}

async function signIn(page: Page, email: string) {
  await signInAs(page, { email: email, password: PASSWORD });
}

test.describe('Guides (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `guide-owner.${TAG}@journey.test` };
  const actor = { id: '', email: `guide-actor.${TAG}@journey.test` };
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const [who, name] of [[owner, `gowner${TAG}`], [actor, `gactor${TAG}`]] as const) {
      who.id = (await stack.createUser({ email: who.email, password: PASSWORD, username: name })).id;
    }
    projectId = (await admin.from('projects').insert({
      title: `Guided ${TAG}`, creator_id: owner.id, status: 'concept', project_type: 'Short Film',
      description: 'A lighthouse keeper hears a ship that sank fifty years ago.',
    }).select('id').single()).data!.id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: actor.id, craft: 'Actor', status: 'confirmed' });
    await admin.from('profiles').update({ ui_prefs: { guide: { hours: 5, experience: 'some', team: 'small' } } }).eq('id', actor.id);
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the owner’s walkthrough, tuned and ticked', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, owner.email);
    await page.goto(`/projects/${projectId}`);

    // First time: how do you work?
    const guide = page.locator('#guide');
    // The setup waits behind one button instead of opening a form on the page.
    await expect(guide.getByRole('heading', { name: 'How do you work?' })).toHaveCount(0, { timeout: 30_000 });
    await guide.getByRole('button', { name: 'Set up the guide · four questions' }).click();
    await expect(guide.getByRole('heading', { name: 'How do you work?' })).toBeVisible({ timeout: 30_000 });
    await guide.getByRole('radio', { name: /^I’ve made a few/ }).click();
    await guide.getByRole('radiogroup', { name: 'Hours a week' }).getByRole('radio', { name: '8h' }).click();
    await guide.getByRole('radio', { name: /^A few friends/ }).click();
    await guide.getByRole('radio', { name: /^Walk me through it/ }).click();
    await guide.getByRole('button', { name: 'Show my guide' }).click();

    // The Next press headlines the guide's step, and says why it is next.
    await expect(page.getByRole('link', { name: /^Next press ·/ })).toContainText(/(First of \d+ steps|The last step) left in /);

    // The short-film guide: the logline is written, so the brief comes first.
    await expect(guide.getByText('Your guide · Short film')).toBeVisible();
    // Inside the Path panel the guide has no title of its own (one Path panel, 2026-12-12): the next step leads This week.
    const week = guide.getByRole('list', { name: 'This week' });
    await expect(week.locator(':scope > li').first()).toContainText('Answer the brief');
    await expect(week.getByText('Walk me through it').first()).toBeVisible();
    const logline = guide.getByRole('switch', { name: /^Write the logline/ });
    await expect(logline).toHaveAttribute('aria-checked', 'true');
    await expect(logline).toBeDisabled();
    // A step that ticks itself says what it read (the Path's rules, BACKLOG 3.63).
    await expect(guide.getByText(/^Read from: A logline of at least ten characters is written: yes$/).first()).toBeVisible();
    await guide.screenshot({ path: 'test-results/guide.png' });
    const violations = await axeViolations(page);
    expect(violations, violations.join('\n')).toEqual([]);

    // Ticked by hand, kept.
    await guide.getByRole('switch', { name: /^Answer the brief/ }).click();
    // The next step now leads This week (its steps are the list's own items; a step's how-to is a nested list).
    await expect(week.locator(':scope > li').first()).toContainText('Gather five references');
    // The tick is the project's (shared), credited to the person who made it.
    await expect.poll(async () => (await admin.from('project_guide_ticks').select('step_key, ticked_by').eq('project_id', projectId)).data)
      .toEqual([{ step_key: 'brief', ticked_by: owner.id }]);

    // Another guide for the same project.
    await guide.getByLabel('Guide', { exact: true }).selectOption('feature');
    await expect(guide.getByText('Your guide · Feature film')).toBeVisible();
    await expect.poll(async () => (await admin.from('guide_progress').select('workflow').eq('user_id', owner.id).single()).data?.workflow).toBe('feature');

    // Less explanation: just the checklist.
    await guide.getByRole('button', { name: 'Tune' }).click();
    await guide.getByRole('radio', { name: /^Just the checklist/ }).click();
    await guide.getByRole('button', { name: 'Save' }).click();
    await expect(guide.getByText('Walk me through it')).toHaveCount(0);
    await expect.poll(async () => (await admin.from('profiles').select('ui_prefs').eq('id', owner.id).single()).data?.ui_prefs?.guide)
      .toEqual({ hours: 8, experience: 'some', team: 'small', depth: 'light' });

    // Put away, and back.
    await guide.getByRole('button', { name: 'Put away' }).click();
    await page.reload();
    await guide.getByRole('button', { name: 'Show the guide' }).click({ timeout: 30_000 });
    await expect(guide.getByText('Your guide · Feature film')).toBeVisible();

    // The writing room leads with the same step (One Path).
    // (The project page leaves its own card out while "Next press" above already names the step.)
    const week2 = (await guide.getByRole('list', { name: 'This week' }).locator(':scope > li').first().textContent())!;
    const script = (await admin.from('scripts').insert({ title: 'Keeper', content: 'INT. LAMP ROOM - NIGHT\n\nShe listens.', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    await page.goto(`/editor?view=write&script=${script}`);
    const card = page.getByTestId('next-card').getByRole('heading');
    await expect(card).toBeVisible({ timeout: 30_000 });
    expect(week2).toContain((await card.textContent())!);
    await page.screenshot({ path: 'test-results/editor-next.png' });
  });

  test('an actor on the crew gets the crew guide for their craft', async ({ page }) => {
    test.setTimeout(90_000);
    await signIn(page, actor.email);
    // The whole path is folded under the Next card; its address opens it.
    await page.goto(`/projects/${projectId}#guide`);
    const guide = page.locator('#guide');
    await expect(guide.getByText('Your guide · On the crew')).toBeVisible({ timeout: 30_000 });
    await expect(guide.getByRole('list', { name: 'This week' }).getByRole('switch', { name: /^Know your scenes/ })).toBeVisible();
    // A phase's steps are rendered once it is opened.
    const pre = guide.getByRole('button', { name: /Pre-Production/ });
    if ((await pre.getAttribute('aria-expanded')) !== 'true') await pre.click();
    await expect(guide.getByRole('switch', { name: /^Learn your lines/, includeHidden: true }).first()).toBeAttached();
    await expect(guide.getByRole('switch', { name: /^Walk the shot list/ })).toHaveCount(0);
    // Nothing of the owner's guide leaks across.
    await expect(guide.getByRole('switch', { name: /^Answer the brief/ })).toHaveCount(0);
  });
});
