import { expect, type Page } from '@playwright/test';

/**
 * Print lives behind one "Print suite" button per document (owner, 2026-12-13); the
 * dialog it opens offers Print / PDF, CSV and Excel. ScriptOS and the call sheet keep
 * their own buttons beside the document. This opens the suite when the document has
 * one, so a spec can then press `Print / PDF: <label>`, `CSV: <label>` or `Excel: <label>`.
 */
export async function openPrintSuite(page: Page, label: string) {
  const suite = page.getByRole('button', { name: `Print suite: ${label}`, exact: true });
  const direct = page.getByRole('button', { name: `Print / PDF: ${label}`, exact: true });
  await expect(suite.or(direct).first()).toBeVisible({ timeout: 30_000 });
  if (await suite.count()) await suite.first().click();
}
