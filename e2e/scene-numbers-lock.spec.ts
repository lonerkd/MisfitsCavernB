import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.9: scene numbers that hold. Sam locks the numbers (each heading gets its #n#), adds a scene between 1 and
// 2, and the Preview numbers it 1A while the scene after stays 2; the text saved carries the numbers. Opt-in:
// E2E_LOCAL_STACK=1. Screenshots go where SHOTS points.

const SCRIPT = ['INT. KITCHEN - NIGHT', '', 'Maya pours coffee.', '', 'EXT. PIER - DAY', '', 'Boats rock.', ''].join('\n');

test.describe('Locked scene numbers (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('lock, add a scene, and it takes a letter', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'scenenums' });
    const project = await stack.createProject(owner, { title: `Numbers ${stack.tag}` });
    const script = (await stack.insert('scripts', { title: 'Numbers', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(SCRIPT, { timeout: 30_000 });

    // The lock sits under View Options in the Tools rail's Scene tab.
    await page.getByRole('tablist', { name: 'Tools' }).getByRole('tab', { name: 'Scene', exact: true }).click();
    const lock = page.getByRole('group', { name: 'Scene number lock' });
    await lock.getByRole('button', { name: 'Lock scene numbers' }).click();
    const LOCKED = SCRIPT.replace('INT. KITCHEN - NIGHT', 'INT. KITCHEN - NIGHT #1#').replace('EXT. PIER - DAY', 'EXT. PIER - DAY #2#');
    await expect(editor).toHaveValue(LOCKED);
    await expect(lock.getByText('Numbers are locked.')).toBeVisible();

    const ADDED = LOCKED.replace('EXT. PIER - DAY #2#', 'INT. HALL - NIGHT\n\nSteps.\n\nEXT. PIER - DAY #2#');
    await editor.fill(ADDED);
    await expect(lock.getByText(/1 added scene has a letter/)).toBeVisible();
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', script).single()).data?.content, { timeout: 30_000 }).toBe(ADDED);

    await page.getByRole('tab', { name: 'Preview', exact: true }).click();
    await expect(page.locator('[data-scene-number="1A"]')).toContainText('INT. HALL - NIGHT');
    await expect(page.locator('[data-scene-number="2"]')).toContainText('EXT. PIER - DAY');
    // The numbers are painted in the margins, not clipped by the page's lazy layout.
    // Measured on screen: off screen, nothing is at the point.
    await page.locator('[data-scene-number="1A"] span').first().scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => { const el = document.querySelector('[data-scene-number="1A"] span') as HTMLElement; const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + 3, r.y + r.height / 2) === el; });
    expect(top).toBe(true);
    // The heading shows without its marker.
    await expect(page.getByText('#2#')).toHaveCount(0);
    if (process.env.SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.SHOTS}/scene-numbers-preview.png` }); }

    // The writing view calls the scenes what the pages do: the rail, and Go to.
    await page.getByRole('tab', { name: 'Write', exact: true }).click();
    await expect(page.getByRole('button', { name: /^Scene 1A\b/ })).toBeVisible();
    await page.keyboard.press('Control+g');
    await page.keyboard.type('1a');
    await expect(page.getByText(/Scene 1A of 3/)).toBeVisible();
    await page.keyboard.press('Enter');
  });
});
