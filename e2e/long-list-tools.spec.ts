import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// Cast, the schedule's strips and the breakdown's elements on the shared long-list bar (3.69), against a project of
// 200 scenes: a jump lands on a far row in well under a few seconds, a miss says so, and density packs the rows.
// Opt-in: E2E_LOCAL_STACK=1.
const NAMES = ['MAYA', 'JONAH', 'ODETTE', 'PRIYA', 'LEO', 'INGRID', 'TOMAS', 'WREN', 'ABEL', 'SUNNY'];
const SCRIPT = Array.from({ length: 200 }, (_, i) => `INT. PLACE ${i + 1} - DAY\n\n${NAMES[i % NAMES.length]}\nLine ${i + 1}.\n`).join('\n');

test.describe('Long-list bar on cast, schedule and elements (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('200 scenes: jump, miss, density', async ({ page, stack }) => {
    test.setTimeout(540_000);
    const owner = await stack.createUser({ label: 'longlist' });
    const project = await stack.createProject(owner, { title: `Long ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Long', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id });
    await signInAs(page, owner);
    await page.goto('/studio?tab=production&view=schedule');
    await chooseProject(page, project.id);
    const admin = stack.admin;
    await expect.poll(async () => (await admin.from('scenes').select('id', { count: 'exact', head: true }).eq('project_id', project.id)).count, { timeout: 240_000 }).toBe(200);

    // Schedule: the strips.
    const jump = page.getByLabel('Jump to scene');
    await expect(jump).toBeVisible({ timeout: 60_000 });
    const t0 = Date.now();
    await jump.fill('PLACE 170');
    await jump.press('Enter');
    const strip = page.getByRole('listitem', { name: /^Scene 170,/ });
    await expect(strip).toBeFocused({ timeout: 10_000 });
    expect(Date.now() - t0, 'a jump across 200 strips is quick').toBeLessThan(8_000);
    await jump.fill('zzz');
    await jump.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'No scene matches' })).toBeVisible();
    const tall = (await strip.boundingBox())!.height;
    await page.getByRole('slider', { name: 'Density' }).click();
    await expect.poll(async () => (await strip.boundingBox())!.height).toBeLessThan(tall);
    await page.getByRole('slider', { name: 'Density' }).click(); // back to comfortable for later tabs

    // Cast: ten speaking characters.
    await page.goto('/studio?tab=production&view=cast');
    const who = page.getByLabel('Jump to character');
    await expect(who).toBeVisible({ timeout: 60_000 });
    await who.fill('wren');
    await who.press('Enter');
    await expect(page.locator('#cast-WREN')).toBeFocused();
    await who.fill('nobody');
    await who.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'No character matches' })).toBeVisible();

    // Elements by category: a dozen of them.
    const { data: cats } = await admin.from('breakdown_categories').select('id, key').eq('project_id', project.id);
    const props = cats?.find((c) => c.key === 'props')?.id;
    expect(props).toBeTruthy();
    await admin.from('breakdown_elements').insert(Array.from({ length: 14 }, (_, i) => ({ project_id: project.id, category_id: props, name: `Prop ${String.fromCharCode(65 + i)}`, status: 'needed' })));
    await page.goto('/studio?tab=production&view=breakdown');
    const el = page.getByLabel('Jump to element');
    await expect(el).toBeVisible({ timeout: 60_000 });
    await el.fill('prop k');
    await el.press('Enter');
    await expect(page.getByRole('button', { name: /^Prop K/ })).toHaveAttribute('aria-expanded', 'true');
    await el.fill('zzz');
    await el.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'No element matches' })).toBeVisible();
  });
});
