import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// Wishlist 4.9: Highland import. A .highland file is a Zip of a TextBundle whose text.fountain is the script (its maker's
// own description). The file is built here with the system's zip tool, the way Highland's own is a plain Zip, and Sam
// imports it from the editor: a new script opens with its words. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = 'Title: Harbour\n\nEXT. HARBOUR - NIGHT\n\nMaya looks out over the water.\n\nMAYA\nNot again.\n';

function highlandFile(): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'highland-'));
  mkdirSync(join(dir, 'Harbour.textbundle', 'assets'), { recursive: true });
  writeFileSync(join(dir, 'Harbour.textbundle', 'text.fountain'), SCRIPT);
  writeFileSync(join(dir, 'Harbour.textbundle', 'info.json'), '{"version":2,"type":"net.daringfireball.markdown"}');
  execFileSync('zip', ['-qr', join(dir, 'Harbour.highland'), 'Harbour.textbundle'], { cwd: dir });
  return readFileSync(join(dir, 'Harbour.highland'));
}

test.describe('Highland import (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('Sam imports a .highland file and the script opens with its words', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const owner = await stack.createUser({ label: 'highland' });
    await signInAs(page, owner);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto('/editor?view=write'); // the write view: the editor opens on Preview otherwise (3.70 S2)
    // Import is a menu item now (the Script picker's and the scenes panel's New menu, panels part C2); the scenes panel
    // holds the file input both use. Wait for the editor's header, then hand the input the file.
    await expect(page.getByRole('button', { name: /^Script: / })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('input[type="file"][accept*=".highland"]')).toHaveCount(1);

    await page.locator('input[type="file"][accept*=".highland"]').setInputFiles({ name: 'Harbour.highland', mimeType: 'application/zip', buffer: highlandFile() });
    const editor = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(editor).toHaveValue(/EXT\. HARBOUR - NIGHT[\s\S]*MAYA\nNot again\./, { timeout: 30_000 });
    await expect.poll(async () => (await stack.admin.from('scripts').select('title').eq('created_by', owner.id)).data?.map((s) => s.title) ?? [], { timeout: 30_000 }).toContain('Harbour');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/highland-import.png` });
  });
});
