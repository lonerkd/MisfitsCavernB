import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.13: keep a project on this device. Sam presses "Keep offline" on the project page, the signal drops, and a
// script Sam never opened on this device still opens in the editor from the kept copy, takes an edit, and the edit
// reaches the server when the signal is back. Opt-in: E2E_LOCAL_STACK=1 (needs a production build: the service worker
// registers only there). Screenshots go where SHOTS points.

const FIRST = 'INT. CABIN - NIGHT\n\nRain on the roof.\n';
const SECOND = 'EXT. AIRSTRIP - DAWN\n\nA small plane waits.\n';

test.describe('Keep a project offline (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a kept script opens and takes an edit with no signal, and syncs when it is back', async ({ page, context, stack }) => {
    test.setTimeout(180_000);
    const owner = await stack.createUser({ label: 'keep' });
    const project = await stack.createProject(owner, { title: `Kept ${stack.tag}` });
    await stack.insert('scripts', { title: 'Cabin', content: FIRST, project_id: project.id, created_by: owner.id, last_edited_by: owner.id });
    const second = (await stack.insert('scripts', { title: 'Airstrip', content: SECOND, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.goto(`/projects/${project.id}`);
    // The service worker must be in charge of the page before it can keep anything.
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.getByRole('button', { name: 'Keep offline' }).click();
    await expect(page.getByRole('button', { name: /Kept offline/ })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText(/Kept on this device: 2 scripts/)).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/keep-offline.png` });

    await context.setOffline(true);
    await page.goto(`/editor?view=write&script=${second}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(SECOND, { timeout: 30_000 });
    const EDITED = `${SECOND}\nThe pilot climbs in.\n`;
    await editor.fill(EDITED);
    await expect(editor).toHaveValue(EDITED);
    // A panel loaded on demand, never opened on this device, still opens offline (its code was kept too).
    await page.getByRole('button', { name: 'Script', exact: true }).click();
    await page.getByRole('button', { name: 'Compare', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Compare script versions' })).toBeVisible();
    await page.keyboard.press('Escape');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/keep-offline-editor.png` });

    await context.setOffline(false);
    await expect.poll(async () => (await stack.admin.from('scripts').select('content').eq('id', second).single()).data?.content, { timeout: 60_000 }).toBe(EDITED);
  });
});
