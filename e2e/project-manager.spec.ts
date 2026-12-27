import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Browser } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { stepDiscTo } from './support/disc';

// The project page's Production Management, as the owner and as crew: tasks,
// budget, milestones and crew are saved and survive a reload; festivals and
// settings are the owner's; adding an unknown username says so.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Production Management (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `pm-owner.${TAG}@journey.test`, username: `pmowner${TAG}` };
  const crew = { id: '', email: `pm-crew.${TAG}@journey.test`, username: `pmcrew${TAG}` };
  const newcomer = { id: '', email: `pm-new.${TAG}@journey.test`, username: `pmnew${TAG}` };
  let projectId = '';

  const signIn = async (browser: Browser, who: { email: string }) => {
    const page = await (await browser.newContext()).newPage();
    await signInAs(page, { email: who.email, password: PASSWORD });
    return page;
  };

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const p of [owner, crew, newcomer]) {
      p.id = (await stack.createUser({ email: p.email, password: PASSWORD, username: p.username })).id;
    }
    projectId = (await admin.from('projects').insert({ title: `Ferry ${TAG}`, creator_id: owner.id }).select('id').single()).data!.id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: crew.id, craft: 'Editor', status: 'confirmed' });
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
    for (const p of [owner, crew, newcomer]) if (p.id) await admin.auth.admin.deleteUser(p.id);
  });

  test('owner and crew manage the production; it saves', async ({ browser }) => {
    test.setTimeout(150_000);
    const sam = await signIn(browser, owner);
    await sam.goto(`/projects/${projectId}`);
    await expect(sam.getByText('Production Management', { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(sam.getByText('⚠')).toHaveCount(0);

    // A task, ticked off.
    await sam.getByPlaceholder('Add a task…').fill(`Lock picture ${TAG}`);
    await sam.getByPlaceholder('Add a task…').press('Enter');
    await expect(sam.getByText(`Lock picture ${TAG}`)).toBeVisible();
    await expect.poll(async () => (await admin.from('project_tasks').select('title').eq('project_id', projectId)).data?.length).toBe(1);
    await sam.getByRole('button', { name: 'toggle', exact: true }).click();
    await expect.poll(async () => (await admin.from('project_tasks').select('completed').eq('project_id', projectId).single()).data?.completed).toBe(true);

    // The budget has one home, Studio › Money: the project page points there and carries no budget form of its own.
    await expect(sam.getByPlaceholder('Category')).toHaveCount(0);
    await expect(sam.getByRole('link', { name: 'Open the budget' })).toBeVisible();

    // A milestone.
    await sam.getByPlaceholder('Milestone').fill(`Picture lock ${TAG}`);
    await sam.getByPlaceholder('Milestone').press('Enter');
    await expect.poll(async () => (await admin.from('timeline_items').select('title').eq('project_id', projectId)).data?.map((r) => r.title)).toEqual([`Picture lock ${TAG}`]);

    // A festival, then its status.
    await sam.getByPlaceholder('Festival name').fill(`Tidewater Fest ${TAG}`);
    await sam.getByLabel('Deadline').last().fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
    await sam.getByPlaceholder('Festival name').locator('xpath=ancestor::div[1]').locator('input[type=number]').fill('45');
    await sam.getByLabel('Submission link').fill('filmfreeway.com/tidewater');
    await sam.getByPlaceholder('Festival name').press('Enter');
    await expect(sam.getByTestId('festival-deadline')).toContainText(/closes in [45] days/);
    await expect(sam.getByText('$45', { exact: true })).toBeVisible();
    await expect(sam.getByRole('link', { name: `Open the Tidewater Fest ${TAG} submission page` })).toHaveAttribute('href', 'https://filmfreeway.com/tidewater');
    // The fees can become one budget line, on the owner's say-so.
    await sam.getByRole('button', { name: 'Add to budget' }).click();
    await expect.poll(async () => (await admin.from('budget_items').select('category, amount').eq('project_id', projectId)).data)
      .toEqual([{ category: 'Festival fees', amount: 45 }]);
    await expect(sam.getByRole('button', { name: 'Add to budget' })).toHaveCount(0);
    await sam.getByRole('slider', { name: `Tidewater Fest ${TAG} submission status` }).click(); // planned → submitted
    await expect.poll(async () => (await admin.from('projects').select('festival_submissions').eq('id', projectId).single()).data?.festival_submissions)
      .toMatchObject([{ name: `Tidewater Fest ${TAG}`, status: 'submitted', fee: 45, url: 'https://filmfreeway.com/tidewater' }]);

    // An insurance policy: bound, with an expiry, warns when it is near.
    await sam.getByLabel('Expires').fill(new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10));
    await sam.getByPlaceholder('Production package, Aviva').fill(`Package ${TAG}`);
    await sam.getByPlaceholder('Production package, Aviva').press('Enter');
    await sam.getByRole('slider', { name: `Package ${TAG} status` }).click(); // quoted → bound
    await expect(sam.getByTestId('deal-watch')).toContainText(/expires in (9|10) days/);
    await expect.poll(async () => (await admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings)
      .toMatchObject({ deals: { insurance: [{ party: `Package ${TAG}`, status: 'bound' }] } });

    // A distributor who signs owes deliveries, each with a date, ticked off as it goes.
    await sam.getByPlaceholder('Mongrel Media, Canada').fill(`Mongrel ${TAG}`);
    await sam.getByPlaceholder('Mongrel Media, Canada').press('Enter');
    const dealStatus = sam.getByRole('slider', { name: `Mongrel ${TAG} status` });
    await dealStatus.click(); // pitched → offer
    await expect(dealStatus).toHaveAttribute('aria-valuetext', 'offer', { timeout: 20_000 });
    await dealStatus.click(); // offer → signed
    await sam.getByPlaceholder('Master, subtitles, key art…').fill('Subtitles');
    await sam.getByPlaceholder('Master, subtitles, key art…').press('Enter');
    await expect(sam.getByTestId('delivery-summary')).toContainText('0 of 1 delivered');
    await sam.getByRole('switch', { name: 'Subtitles delivered' }).click();
    await expect(sam.getByTestId('delivery-summary')).toContainText('all 1 delivered');
    await expect.poll(async () => (await admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings)
      .toMatchObject({ deals: { distribution: [{ party: `Mongrel ${TAG}`, status: 'signed', deliveries: [{ item: 'Subtitles', done: true }] }] } });

    // The project's own stages: skip one, rename another; both are saved on the project.
    await sam.getByRole('switch', { name: 'skip Post-Production' }).click();
    await sam.getByLabel('Name for Production', { exact: true }).fill('Principal photography');
    await sam.getByLabel('Name for Production', { exact: true }).blur();
    await expect.poll(async () => (await admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings)
      .toMatchObject({ stages: { skip_phases: ['post-production'], phase_labels: { production: { label: 'Principal photography' } } } });

    await expect(sam.getByLabel('Default script format')).toBeVisible();
    if (process.env.SHOTS) await sam.screenshot({ path: `${process.env.SHOTS}/project-manager-controls.png`, fullPage: true });
    // Crew: an unknown name is refused; a real one joins.
    await sam.locator('#add-crew-username').fill(`nobody${TAG}`);
    await sam.getByRole('button', { name: 'ADD TO CREW' }).click();
    await expect(sam.getByText(`No user "nobody${TAG}"`)).toBeVisible();
    await sam.locator('#add-crew-username').fill(newcomer.username);
    await sam.getByRole('button', { name: 'ADD TO CREW' }).click();
    await expect.poll(async () => (await admin.from('project_crew').select('user_id').eq('project_id', projectId).eq('user_id', newcomer.id)).data?.length).toBe(1);

    // A module switched off.
    await sam.getByRole('switch', { name: 'toggle Lounge' }).click();
    await expect.poll(async () => ((await admin.from('projects').select('settings').eq('id', projectId).single()).data?.settings as { modules?: { lounge?: boolean } })?.modules?.lounge).toBe(false);

    // All of it is still there after a reload.
    await sam.reload();
    await expect(sam.getByText(`Lock picture ${TAG}`)).toBeVisible({ timeout: 30_000 });
    // The milestone shows in the overview's timeline as well as the manager.
    await expect(sam.getByText(`Picture lock ${TAG}`)).toHaveCount(2);
    await expect(sam.getByText(`Tidewater Fest ${TAG}`)).toBeVisible();
    await expect(sam.getByText(newcomer.username).filter({ visible: true }).first()).toBeVisible();

    // The pitch board lives in Library § Pitch (the old page redirects there).
    // Opening it makes nothing; starting it makes one; opening it again reuses it.
    await sam.goto(`/projects/${projectId}/pitch`);
    await expect(sam).toHaveURL(/tab=library&section=pitch/);
    await sam.getByRole('button', { name: 'Start the pitch board' }).click({ timeout: 30_000 });
    await expect(sam.getByText(`Ferry ${TAG}`).first()).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => (await admin.from('portfolio_projects').select('id').eq('source_project_id', projectId)).data?.length).toBe(1);
    await sam.reload();
    await expect(sam.getByText(`Ferry ${TAG}`).first()).toBeVisible({ timeout: 30_000 });
    expect((await admin.from('portfolio_projects').select('id').eq('source_project_id', projectId)).data?.length).toBe(1);

    // Crew work the tasks, but festivals and settings are the owner's.
    const jo = await signIn(browser, crew);
    await jo.goto(`/projects/${projectId}`);
    await expect(jo.getByText('Production Management', { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(jo.getByText(`Lock picture ${TAG}`)).toBeVisible();
    await jo.getByPlaceholder('Add a task…').fill(`Conform ${TAG}`);
    await jo.getByPlaceholder('Add a task…').press('Enter');
    await expect.poll(async () => (await admin.from('project_tasks').select('title').eq('project_id', projectId)).data?.length).toBe(2);
    await expect(jo.getByPlaceholder('Festival name')).toHaveCount(0);
    await expect(jo.getByRole('switch', { name: 'toggle Lounge' })).toHaveCount(0);
    await expect(jo.getByText('⚠')).toHaveCount(0);
  });

  test('Studio › Promos: a campaign is added, moved on and removed', async ({ browser }) => {
    test.setTimeout(120_000);

    const sam = await signIn(browser, owner);
    await sam.goto('/studio');
    await chooseProject(sam, projectId);
    await sam.goto('/studio?tab=promos');
    // Promos opens in Development (Run D D4): promotion planning starts early.
    await sam.getByRole('button', { name: 'New campaign' }).click();
    await sam.getByLabel('Campaign title').fill(`Premiere ${TAG}`);
    await sam.getByLabel('Platform').fill('Harbour Film Festival');
    await sam.getByLabel('Budget in dollars').fill('1200');
    await sam.getByLabel('Campaign start date').fill('2027-01-15');
    await sam.getByRole('button', { name: 'Add', exact: true }).click();
    await expect.poll(async () => (await admin.from('campaigns').select('title, budget').eq('project_id', projectId)).data)
      .toEqual([{ title: `Premiere ${TAG}`, budget: 1200 }]);
    await expect.poll(async () => (await admin.from('campaigns').select('start_date').eq('project_id', projectId).single()).data?.start_date).toBe('2027-01-15');

    // The stage is a stepped disc (Drafting → Live → Wrapped).
    await stepDiscTo(sam.getByRole('slider', { name: `Stage of Premiere ${TAG}` }), 'Live');
    await expect.poll(async () => (await admin.from('campaigns').select('status').eq('project_id', projectId).single()).data?.status).toBe('live');

    await sam.getByRole('button', { name: `Delete Premiere ${TAG}` }).click();
    await sam.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect.poll(async () => (await admin.from('campaigns').select('id').eq('project_id', projectId)).data?.length).toBe(0);
  });
});
