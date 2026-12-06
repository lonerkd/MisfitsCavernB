import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Storyboard marks: arrows drawn on a shot's frame and tags on the shot save to the shot, survive a reload, and can be taken
// away again. Real browser, real local Supabase. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. KITCHEN - DAY', '', 'MAYA', 'Still up.', ''].join('\n');

test.describe('Storyboard arrows and tags (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('draw an arrow, tag the shot, reload, remove them', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const admin = stack.admin;
    const owner = await stack.createUser({ label: 'marks' });
    const project = await stack.createProject(owner, { title: `Marks ${stack.tag}`, status: 'production' });
    await stack.insert('scripts', { title: 'Marks', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id });

    await signInAs(page, owner);
    await page.goto('/studio?tab=scenes');
    const picker = page.getByLabel('Active project');
    await picker.waitFor();
    if ((await picker.inputValue()) !== project.id) await picker.selectOption(project.id);
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('project_id', project.id).is('removed_at', null)).data?.length, { timeout: 30_000 }).toBe(1);
    const scene = (await admin.from('scenes').select('id').eq('project_id', project.id).single()).data!;
    expect((await admin.from('shots').insert({ project_id: project.id, scene_id: scene.id, shot_number: '1A', created_by: owner.id })).error).toBeNull();
    await page.reload();

    const stored = async () => (await admin.from('shots').select('frame_arrows, frame_tags').eq('scene_id', scene.id).single()).data!;

    // A tag: typed, Enter, saved.
    const tagBox = page.getByLabel('Add a tag to shot 1.1A').first();
    await tagBox.waitFor({ timeout: 30_000 });
    await tagBox.fill('push in');
    await tagBox.press('Enter');
    await expect.poll(async () => (await stored()).frame_tags, { timeout: 15_000 }).toEqual(['push in']);

    // An arrow: switch drawing on, drag across the frame.
    await page.getByRole('button', { name: 'Draw arrows on shot 1.1A' }).first().click();
    const frame = page.getByRole('img', { name: /Shot 1.1A: draw arrows/ });
    const box = (await frame.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.7);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 5 });
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.3, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await stored()).frame_arrows, { timeout: 15_000 }).toHaveLength(1);
    const arrow = (await stored()).frame_arrows as Array<{ x1: number; y1: number; x2: number; y2: number }>;
    expect(arrow[0]!.x2).toBeGreaterThan(arrow[0]!.x1 + 600); // left to right, about 60% of the 1600-wide frame
    expect(arrow[0]!.y2).toBeLessThan(arrow[0]!.y1);          // upward

    // They are still there after a reload, and the arrow shows over the frame.
    await page.reload();
    await expect(page.getByRole('img', { name: /Shot 1.1A: 1 arrow on the frame/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('push in').first()).toBeVisible();

    // Taking them away saves too.
    await page.getByRole('button', { name: 'Clear arrows' }).first().click();
    await page.getByRole('button', { name: 'Remove the tag push in from shot 1.1A' }).click();
    await expect.poll(async () => await stored(), { timeout: 15_000 }).toEqual({ frame_arrows: [], frame_tags: [] });
  });
});
