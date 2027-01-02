import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.11: the Locations view draws the places that have coordinates on a plain map, says how far each is from the one you measure
// from, and names the places still to place. No map service. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. HARBOUR OFFICE - DAY', '', 'A page.', '', 'EXT. FOREST ROAD - DAY', '', 'Another.', '', 'INT. HOSPITAL - NIGHT', '', 'Third.', '', 'INT. CANNERY - DAY', '', 'Fourth.', ''].join('\n');

test.describe('Locations map (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('placed places are pinned and measured, unplaced ones are named, and a row opens its place', async ({ page, stack }) => {
    test.setTimeout(180_000);
    const sam = await stack.createUser({ label: 'locmap' });
    const project = await stack.createProject(sam, { title: `Map ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto('/studio?tab=production&view=locations');
    await chooseProject(page, project.id);
    await expect(page.getByRole('button', { name: /^HARBOUR OFFICE/ })).toBeVisible({ timeout: 40_000 });

    // Three places get coordinates (about 7 km apart); the cannery does not.
    const where: Record<string, [number, number]> = { 'HARBOUR OFFICE': [49.29, -123.12], 'FOREST ROAD': [49.29, -123.02], HOSPITAL: [49.35, -123.12] };
    for (const [name, [latitude, longitude]] of Object.entries(where)) {
      await stack.admin.from('project_locations').update({ latitude, longitude, timezone: 'America/Vancouver' }).eq('project_id', project.id).eq('name', name);
    }
    await page.reload();
    await chooseProject(page, project.id);

    const map = page.getByRole('region', { name: 'Map of the places' });
    await expect(map.getByRole('button', { name: /Map · 3 of 4 places placed/ })).toBeVisible({ timeout: 40_000 });
    await map.getByRole('button', { name: /Map · 3 of 4/ }).click();
    await expect(map.getByTestId('locations-map-canvas')).toBeVisible();
    // Measured from the first place in the list by default (the forest road); the harbour is about seven kilometres west of it.
    await expect(map.getByRole('button', { name: /^HARBOUR OFFICE, 7\.\d km from FOREST ROAD/ })).toBeVisible();
    await expect(map.getByText(/Not placed yet: CANNERY/)).toBeVisible();
    // Measuring from the hospital changes the distances; the row opens its place.
    await map.getByRole('combobox').selectOption('HOSPITAL');
    await expect(map.getByRole('button', { name: /^HARBOUR OFFICE, 6\.\d km from HOSPITAL/ })).toBeVisible();
    await map.getByRole('button', { name: /^FOREST ROAD, \d\.\d km from HOSPITAL. Open it$/ }).click();
    await expect(page.getByRole('button', { name: /^FOREST ROAD/, expanded: true })).toBeVisible();
  });
});
