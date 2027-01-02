import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.11: a place's mood board, started and opened from Locations, tied to the place by id (so a rename keeps it).
// Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. HARBOUR OFFICE - DAY', '', 'A page.', '', 'EXT. FOREST ROAD - DAY', '', 'Another.'].join('\n');

for (const vp of [{ name: 'desktop', width: 1400, height: 1000 }, { name: 'phone', width: 390, height: 844 }]) {
  test.describe(`Place boards, ${vp.name} (local Supabase)`, () => {
    test.skip(!stackEnabled, stackSkipReason);

    test('start a board from a place, find it again after a rename, and open it', async ({ page, stack }) => {
      test.setTimeout(180_000);
      const sam = await stack.createUser({ label: `pboard${vp.name}` });
      const project = await stack.createProject(sam, { title: `Boards ${stack.tag}`, status: 'pre-production' });
      await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
      await signInAs(page, sam);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/studio?tab=production&view=locations');
      await chooseProject(page, project.id);
      await page.getByRole('button', { name: /^HARBOUR OFFICE/ }).click({ timeout: 40_000 });

      const boards = page.getByRole('region', { name: 'HARBOUR OFFICE mood boards' });
      await expect(boards.getByText(/No board yet/)).toBeVisible();
      await boards.getByRole('button', { name: /Start a board/ }).click();
      // The new board opens in Library › Mood boards.
      await expect(page).toHaveURL(/section=boards/);

      // Rename the place; the board is still its board.
      await stack.admin.from('project_locations').update({ name: 'HARBOR DOCKS' }).eq('project_id', project.id).eq('name', 'HARBOUR OFFICE');
      await page.goto('/studio?tab=production&view=locations');
      await chooseProject(page, project.id);
      await page.getByRole('button', { name: /^HARBOR DOCKS/ }).click({ timeout: 40_000 });
      await expect(page.getByRole('region', { name: 'HARBOR DOCKS mood boards' }).getByRole('button', { name: /HARBOUR OFFICE board/ })).toBeVisible();
    });
  });
}
