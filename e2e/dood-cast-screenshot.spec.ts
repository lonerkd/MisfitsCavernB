import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Gate 4: seeded cast screenshot for the DOOD codes slice (BACKLOG 3.79 d).
// Seeds a project + script with two cast members across three shoot days and
// takes a screenshot of the Day-out-of-days view to confirm SW/H/WF/SWF codes.
const PASSWORD = randomUUID();
const SCRIPT = 'INT. ROOM A - DAY\n\nMAYA\nHello.\n\nINT. ROOM B - DAY\n\nJO\nGo.\n\nINT. ROOM A - NIGHT\n\nMAYA\nGoodnight.\n';

test.describe('Day-out-of-days codes (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let email = '';
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    const tag = Date.now().toString(36);
    email = `dood.${tag}@journey.test`;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `dood${tag}` })).id;
    projectId = (await stack.insert('projects', { title: 'DOOD codes', creator_id: userId, status: 'production' })).id as string;
    const script = await stack.insert<{ id: string }>('scripts', { title: 'DOOD codes', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
    // Schedule scenes across three shoot days so the DOOD table has multi-day cast data.
    const { data: scenes, error } = await stack.admin.from('scenes').select('id').eq('script_id', script.id).order('scene_number');
    if (error || !scenes?.length) return;
    for (const [i, sc] of scenes.entries()) {
      await stack.admin.from('scenes').update({ shoot_day: i + 1 }).eq('id', sc.id);
    }
  });

  test('DOOD view shows SW, H, WF codes for a cast member across three shoot days', async ({ page }, info) => {
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/studio?project=${projectId}&tab=production&view=dood`);
    await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
    await page.waitForTimeout(800);

    const screenshot = await page.screenshot({ fullPage: false });
    await info.attach('dood-cast.png', { body: screenshot, contentType: 'image/png' });

    // MAYA is on days 1 and 3, so: SW on day 1, H on day 2, WF on day 3
    const rows = page.locator('table').locator('tr');
    const mayaRow = rows.filter({ hasText: 'MAYA' });
    await expect(mayaRow).toBeVisible();
    const cells = mayaRow.locator('td');
    await expect(cells.nth(0)).toHaveText('SW');
    await expect(cells.nth(1)).toHaveText('H');
    await expect(cells.nth(2)).toHaveText('WF');

    // JO is only on day 2: single day = SWF
    const joRow = rows.filter({ hasText: 'JO' });
    await expect(joRow).toBeVisible();
    await expect(joRow.locator('td').nth(1)).toHaveText('SWF');
  });
});
