import { expect, type Page } from '@playwright/test';

// One project verb (3.67 slice 5, 3.69): the Studio's native project select and its project bar are gone (owner, 2026-12-12:
// switching lives in the island). A link carrying ?project=<id> opens that project (the Studio applies it, then strips it from
// the address). Specs choose their project through that link.

/** The Studio is showing its project: the section tabs are up, or it is asking which project to open. */
export const studioProjectHeader = (page: Page) =>
  page.getByRole('tablist', { name: 'Studio sections' }).or(page.getByRole('heading', { name: 'Choose a project' }));

/** The island's project switcher button, and the pill that names the active project (its tip). */
const islandSwitch = (page: Page) => page.locator('[data-taskbar]').getByRole('button', { name: 'Switch project', exact: true });
const islandProjectTip = (page: Page, title: string) => page.locator(`[data-taskbar] [data-tip="${title.replace(/"/g, '\\"')}"]`);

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
  await studioProjectHeader(page).waitFor({ timeout });
  if (await islandProjectTip(page, title).count()) return;
  await page.locator('[data-taskbar] .mc-taskbar').hover();
  await islandSwitch(page).click();
  await page.getByRole('listbox', { name: 'Projects' }).getByRole('option', { name: title }).first().click();
  await expect(islandProjectTip(page, title)).toBeAttached({ timeout });
}

/** The project this device has active (what the Studio and the editor open). */
export const activeProjectOf = (page: Page) => page.evaluate(() => localStorage.getItem('mc_active_project'));
