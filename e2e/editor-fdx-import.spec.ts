import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.9: Final Draft import. A paragraph Final Draft forces onto a new page (StartsNewPage="Yes") keeps that
// break as the script's own page break (===). Sam imports the file from the editor. Opt-in: E2E_LOCAL_STACK=1.
const para = (type: string, text: string, newPage = false) =>
  `<Paragraph Type="${type}" StartsNewPage="${newPage ? 'Yes' : 'No'}"><Text>${text}</Text></Paragraph>`;
const FDX = `<?xml version="1.0" encoding="UTF-8"?><FinalDraft DocumentType="Script" Version="3"><Content>${[
  para('Scene Heading', 'EXT. HARBOUR - NIGHT'),
  para('Action', 'Maya looks out over the water.'),
  para('Scene Heading', 'INT. CAB - DAY', true),
  para('Action', 'Rain.'),
].join('')}</Content></FinalDraft>`;

test.describe('Final Draft import (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam imports an .fdx and its forced page break is in the script', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'fdx-import' });
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/editor?view=write');
    await expect(page.getByRole('button', { name: /^Script: / })).toBeVisible({ timeout: 30_000 });
    const input = page.locator('input[type="file"][accept*=".fdx"]');
    await expect(input).toHaveCount(1);

    await input.setInputFiles({ name: 'Harbour.fdx', mimeType: 'application/xml', buffer: Buffer.from(FDX) });
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(/Maya looks out over the water\.\n+===\n+INT\. CAB - DAY/, { timeout: 30_000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/fdx-import.png` });
  });

  test('Sam exports a script with a page break and imports the file back', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const source = 'INT. ROOM - DAY\n\nRain.\n\n===\n\nINT. CAB - DAY\n\nMore rain.\n';
    const owner = await stack.createUser({ label: 'fdx-break' });
    const project = await stack.createProject(owner, { title: `Break ${stack.tag}`, status: 'pre-production' });
    const script = (await stack.insert('scripts', { title: 'Break', content: source, project_id: project.id, created_by: owner.id, last_edited_by: owner.id })).id;
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/editor?view=write&script=${script}`);
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(source, { timeout: 30_000 });

    await page.getByRole('button', { name: /^Export/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menu', { name: 'Export' }).getByRole('menuitem', { name: /\.fdx/i }).click(),
    ]);
    const xml = readFileSync((await download.path())!, 'utf8');
    expect(xml).toMatch(/<Paragraph Type="Scene Heading"[^>]*StartsNewPage="Yes"/);
    expect(xml).not.toContain('===');

    await page.locator('input[type="file"][accept*=".fdx"]').setInputFiles({ name: 'Back.fdx', mimeType: 'application/xml', buffer: Buffer.from(xml) });
    await expect(page.getByRole('button', { name: /^Script: Back/ })).toBeVisible({ timeout: 30_000 });
    await expect(editor).toHaveValue(/Rain\.\n+===\n+INT\. CAB - DAY/, { timeout: 30_000 });
  });
});
