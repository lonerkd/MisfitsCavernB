import { expect, type Page } from '@playwright/test';

// One project verb (3.67 slice 5, 3.69): the Studio's native project select is
// gone. Its header names the project and opens the island's switcher; a link
// carrying ?project=<id> opens that project (the Studio applies it, then strips
// it from the address). Specs choose their project through that link.

/** The Studio header's project button (it opens the island's project switcher). */
export const studioProjectHeader = (page: Page) =>
  page.getByRole('button', { name: /^(Active project: .+\. Switch project|Choose a project)$/ });

/**
 * Make `projectId` the active project. Call it on a Studio page; it stays on the same tab.
 * A device that never chose a project shows the first one without saving it, so the choice is
 * saved first and the page reopened with ?project=<id>, which the Studio applies (or, when it is
 * already the one showing, simply strips).
 */
export async function chooseProject(page: Page, projectId: string, opts: { timeout?: number } = {}): Promise<void> {
  const timeout = opts.timeout ?? 20_000;
  await studioProjectHeader(page).waitFor({ timeout });
  if ((await page.evaluate(() => localStorage.getItem('mc_active_project'))) === projectId) return;
  await page.evaluate((id) => localStorage.setItem('mc_active_project', id), projectId);
  const url = new URL(page.url());
  url.searchParams.set('project', projectId);
  await page.goto(url.toString());
  await expect.poll(() => new URL(page.url()).searchParams.get('project'), { timeout }).toBeNull();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mc_active_project')), { timeout }).toBe(projectId);
  await studioProjectHeader(page).waitFor({ timeout });
}

/** The same switch through the island's project list, by the project's title — what a person does from the Studio header. */
export async function chooseProjectNamed(page: Page, title: string, opts: { timeout?: number } = {}): Promise<void> {
  const timeout = opts.timeout ?? 20_000;
  const header = studioProjectHeader(page);
  await header.waitFor({ timeout });
  if ((await header.getAttribute('aria-label')) === `Active project: ${title}. Switch project`) return;
  await header.click();
  await page.getByRole('listbox', { name: 'Projects' }).getByRole('option', { name: title }).first().click();
  await expect(page.getByRole('button', { name: `Active project: ${title}. Switch project`, exact: true })).toBeVisible({ timeout });
}

/** The project this device has active (what the Studio and the editor open). */
export const activeProjectOf = (page: Page) => page.evaluate(() => localStorage.getItem('mc_active_project'));
