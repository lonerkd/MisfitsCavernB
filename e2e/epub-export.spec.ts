import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.9: a screenplay exports as an ePub. Sam picks E-book in the Export menu: the download is a zip whose first entry is the stored
// mimetype, with the script's heading, dialogue and emphasis in its chapter. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['Title: Night Bus', 'Author: Sam', '', 'INT. BUS - NIGHT', '', 'She sits. *Quiet* and **tired**.', '', 'MARA', 'Are we there yet?', ''].join('\n');

test.describe('ePub export (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Export › E-book downloads an .epub with the script in it, and says so', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'epub' });
    const project = await stack.createProject(owner, { title: `Epub ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Night Bus', content: SCRIPT, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;

    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveValue(SCRIPT, { timeout: 30_000 });

    await page.getByRole('button', { name: /^Export/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menu', { name: 'Export' }).getByRole('menuitem', { name: /\.epub/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.epub$/);
    const raw = readFileSync((await download.path())!).toString('latin1');
    expect(raw.slice(0, 4)).toBe('PK\u0003\u0004');
    expect(raw.slice(30, 38)).toBe('mimetype');
    expect(raw).toContain('application/epub+zip');
    expect(raw).toContain('<h2>INT. BUS - NIGHT</h2>');
    expect(raw).toContain('<em>Quiet</em>');
    expect(raw).toContain('<strong>tired</strong>');
    expect(raw).toContain('<p class="character">MARA</p>');
    await expect(page.getByText('Exported as .epub')).toBeVisible();
  });
});
