import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.9: Celtx import. A desktop .celtx file is a Zip with project.rdf and the script as script-*.html. Built here
// with the system's zip tool (no file written by Celtx itself was available). Sam imports it from the editor, then takes
// it out again as .fdx with its elements intact. Opt-in: E2E_LOCAL_STACK=1.
const p = (cls: string, text: string) => `<p class="${cls}">${text}</p>`;
const HTML = `<!DOCTYPE html><html><body>${[
  p('sceneheading', 'ext. harbour - night'), p('action', 'Maya looks out over the water.'),
  p('character', 'maya'), p('dialog', 'Not again.'),
].join('\n')}</body></html>`;

function celtxFile(): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'celtx-'));
  writeFileSync(join(dir, 'project.rdf'), '<rdf:RDF/>');
  writeFileSync(join(dir, 'script-a1.html'), HTML);
  execFileSync('zip', ['-qr', join(dir, 'Harbour.celtx'), 'project.rdf', 'script-a1.html'], { cwd: dir });
  return readFileSync(join(dir, 'Harbour.celtx'));
}

test.describe('Celtx import (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam imports a .celtx file, and it leaves as .fdx with its elements', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const owner = await stack.createUser({ label: 'celtx' });
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/editor?view=write');
    await expect(page.getByRole('button', { name: /^Script: / })).toBeVisible({ timeout: 30_000 });
    const input = page.locator('input[type="file"][accept*=".celtx"]');
    await expect(input).toHaveCount(1);

    await input.setInputFiles({ name: 'Harbour.celtx', mimeType: 'application/zip', buffer: celtxFile() });
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(/EXT\. HARBOUR - NIGHT\n+Maya looks out over the water\.\n+MAYA\nNot again\./, { timeout: 30_000 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/celtx-import.png` });

    await page.getByRole('button', { name: /^Export/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menu', { name: 'Export' }).getByRole('menuitem', { name: /\.fdx/i }).click(),
    ]);
    const xml = readFileSync((await download.path())!, 'utf8');
    for (const type of ['Scene Heading', 'Action', 'Character', 'Dialogue']) expect(xml).toContain(`<Paragraph Type="${type}"`);
  });
});
