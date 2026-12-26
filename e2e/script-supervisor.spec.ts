import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject, studioProjectHeader } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { linkCast } from './support/cast';

// The director's day at a glance, in a real browser against a local stack: a Direction craft sees the next shoot day's scenes, the
// shots planned for each and what still needs them; a gaffer and an outsider see no such card. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36) + randomUUID().slice(0, 4); // unique per --repeat-each worker
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function axeViolations(page: Page): Promise<string[]> {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 140)}`).join(' | ')}`);
  });
}


test.describe('Script supervisor: lined script and selected takes (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `ss-owner.${TAG}@journey.test` };
  let projectId = '';
  const SCRIPT = 'INT. KITCHEN - DAY\n\nMAYA waits by the stove.\n\nMAYA\nYou’re late.\n\nBEN\nTraffic.\n\nMAYA\nSit.\n';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `ssowner${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Lined ${TAG}`, creator_id: owner.id, status: 'production' }).select('id').single()).data!.id;
    const scriptId = (await admin.from('scripts').insert({ title: 'Lined', content: SCRIPT, project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    const sceneId = (await admin.from('scenes').insert({ project_id: projectId, script_id: scriptId, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY', location: 'Kitchen', shoot_day: 1 }).select('id').single()).data!.id;
    await linkCast(admin, projectId, sceneId, ['MAYA', 'BEN']);
    await admin.from('shots').insert({ project_id: projectId, scene_id: sceneId, shot_number: '1A', description: 'Wide master' });
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  const signIn = async (page: Page) => {
    await signInAs(page, { email: owner.email, password: PASSWORD });
  };

  const log = async (page: Page, take: string, from: string, to: string, opts: { shot?: boolean; circle?: boolean } = {}) => {
    // The scene stays chosen after the first take: link it only the first time. One pick, no retry: the list offers nothing until
    // the scenes are read, so the first choice is a scene (it used to be "Other" for a moment, 3.37).
    const unlink = page.getByLabel('Unlink scene 1');
    if (!(await unlink.isVisible())) await page.getByLabel('Scene: add a scene').selectOption({ index: 1 });
    await expect(unlink).toBeVisible();
    if (opts.shot) {
      const shot = page.getByLabel('Shot', { exact: true });
      await expect(shot).toBeEnabled({ timeout: 30_000 });
      await shot.selectOption({ index: 1 });
    }
    await page.getByPlaceholder('1A').fill(take);
    await page.getByLabel('From line', { exact: true }).fill(from);
    await page.getByLabel('To line', { exact: true }).fill(to);
    if (opts.circle) await page.getByRole('switch', { name: 'Circle', exact: true }).click();
    // Every typed field still holds what was typed: a render landing mid-keystroke once wrote the old value back (3.37).
    await expect(page.getByPlaceholder('1A')).toHaveValue(take);
    await expect(page.getByLabel('From line', { exact: true })).toHaveValue(from);
    await expect(page.getByLabel('To line', { exact: true })).toHaveValue(to);
    await page.getByRole('button', { name: 'Log', exact: true }).click();
    await expect(page.getByRole('list', { name: 'Takes' }).getByText(take, { exact: true })).toBeVisible({ timeout: 20_000 });
  };

  test('a scene picked while the scenes are still loading is a scene, not "Other"', async ({ page }) => {
    await signIn(page);
    await page.goto('/studio?tab=production&view=scriptsup');
    await chooseProject(page, projectId, { timeout: 30_000 });
    let release = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    await page.route('**/rest/v1/scenes?*', async (route) => { await gate; await route.continue(); });
    await page.reload();
    const addScene = page.getByLabel('Scene: add a scene');
    await expect(addScene).toBeDisabled({ timeout: 30_000 });
    await expect(addScene.locator('option')).toHaveText(['Loading scenes…']);
    // Picked now, once: it waits for the list, and the first choice in it is the scene.
    const picked = addScene.selectOption({ index: 1 });
    release();
    await picked;
    await expect(page.getByLabel('Unlink scene 1')).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('a failed scene read is said in the lined script, and "Try again" lines the scene', async ({ page }) => {
    await signIn(page);
    await page.goto('/studio?tab=production&view=scriptsup');
    await chooseProject(page, projectId, { timeout: 30_000 });
    await page.route('**/rest/v1/scenes?*', (route) => (route.request().method() === 'GET'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"the scenes read failed"}' })
      : route.continue()));
    await page.reload();
    const lined = page.getByRole('region', { name: 'Lined script' });
    await expect(lined.getByRole('alert')).toContainText('Could not load the scenes.', { timeout: 30_000 });
    // A failed read is not an empty project.
    await expect(lined.getByText(/Add a scene to the project/)).toHaveCount(0);
    // Nor does the Scene field ask for a choice it cannot offer.
    await expect(page.getByLabel('Scene: add a scene').locator('option')).toHaveText(['Scenes could not be read', 'Other (not written yet)…']);
    // The form's Scene field offers the retry too, without lifting itself off its row.
    await expect(page.getByRole('alert').filter({ hasText: 'Could not load the scenes.' })).toHaveCount(2);
    const bottom = async (name: string) => { const b = (await page.getByRole('combobox', { name, exact: true }).boundingBox())!; return Math.round(b.y + b.height); };
    expect(await bottom('Scene: add a scene')).toBe(await bottom('Shot'));
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await lined.getByRole('button', { name: 'Try again' }).click();
    await expect(lined.getByRole('table', { name: /Lined script, scene 1/ })).toBeVisible({ timeout: 30_000 });
    await expect(lined.getByRole('alert')).toHaveCount(0);
    // No take yet, so no bar columns: the line's number still sits beside its words, not above them.
    const cells = lined.getByRole('table').getByRole('row').nth(1).getByRole('cell');
    const [n, words] = [await cells.first().boundingBox(), await cells.last().boundingBox()];
    expect(words!.y).toBe(n!.y);
    expect(words!.x).toBeGreaterThan(n!.x);
  });

  test('log takes with their lines, see the lined script and the lines nothing covers, one selected take per shot', async ({ page }) => {
    test.setTimeout(180_000);
    await signIn(page);
    await page.goto('/studio?tab=production&view=scriptsup');
    await chooseProject(page, projectId, { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Script supervisor' })).toBeVisible({ timeout: 30_000 });

    await log(page, 'T1', '1', '3', { shot: true, circle: true });
    await log(page, 'T2', '1', '3', { shot: true, circle: true });

    // One selected take per shot: logging T2 circled took the selection from T1.
    await expect(page.getByRole('button', { name: 'Circle take T1' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Uncircle take T2' })).toHaveAttribute('aria-pressed', 'true');

    // The lined script: seven numbered lines, bars for the takes that cover them, and the lines no selected take covers.
    const table = page.getByRole('table', { name: /Lined script, scene 1/ });
    await expect(table).toBeVisible({ timeout: 30_000 });
    await expect(table.getByText('Traffic.')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Not covered by a selected take' })).toContainText('lines 4–7');
    await expect(table.getByLabel('Take T2 covers line 3')).toBeVisible();
    await expect(table.getByLabel('Take T1 covers line 3')).toBeVisible();

    // A take for the rest of the scene, no shot, off camera: every line is now covered.
    await page.getByRole('switch', { name: 'Off camera' }).click();
    await log(page, 'T3', '4', '7', { circle: true });
    await expect(page.getByRole('status').filter({ hasText: 'Every line is covered by a selected take.' })).toBeVisible();
    await expect(table.getByLabel(/Take T3 covers line 5, off camera/)).toBeVisible();

    // The same lines on the pages the crew holds: the bars sit beside the rows each take covers.
    await page.getByLabel('Lined script layout').selectOption('pages');
    const paged = page.getByTestId('paged-lined-script');
    await expect(paged.getByRole('region', { name: 'Page 1' })).toBeVisible();
    await expect(paged.getByText('Traffic.')).toBeVisible();
    await expect(paged.getByLabel(/^Take T2 circled/).first()).toBeVisible();
    if (process.env.SHOTS) await paged.screenshot({ path: `${process.env.SHOTS}/lined-pages.png` });
    await page.getByLabel('Lined script layout').selectOption('column');

    // What the editor should use, by scene and shot.
    const picks = page.getByRole('list', { name: 'Selected takes' });
    await expect(picks).toContainText('Scene 1');
    await expect(picks).toContainText('1A: take T2');
    await expect(picks).toContainText('No shot linked: take T3');
    await expect(picks).not.toContainText('take T1');

    // A continuity photo from the library rides on a take: chosen in the form, shown on the take, and kept after a reload.
    const photo = await admin.from('media').insert({ project_id: projectId, kind: 'image', title: 'Slate photo', external_url: 'https://example.com/slate.jpg' });
    expect(photo.error).toBeNull();
    await page.reload();
    await studioProjectHeader(page).waitFor({ timeout: 30_000 });
    await expect(page.getByLabel(/Continuity photo/).locator('option', { hasText: 'Slate photo' })).toHaveCount(1, { timeout: 30_000 });
    await page.getByLabel(/Continuity photo/).selectOption({ label: 'Slate photo' });
    await page.getByLabel('Duration (seconds)').fill('42');
    await expect(page.getByLabel('Duration (seconds)')).toHaveValue('42');
    await log(page, 'T4', '1', '2', { circle: false });
    // The take's duration shows on its row as m:ss.
    await expect(page.getByRole('list', { name: 'Takes' }).getByText('0:42', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('img', { name: 'Continuity photo for take T4: Slate photo' })).toBeVisible({ timeout: 15_000 });

    // It survives a reload (the takes are real records).
    await page.reload();
    await studioProjectHeader(page).waitFor({ timeout: 30_000 });
    await expect(page.getByRole('list', { name: 'Takes' }).getByText('T3', { exact: true })).toBeVisible({ timeout: 30_000 });
    expect(await axeViolations(page)).toEqual([]);
  });
});
