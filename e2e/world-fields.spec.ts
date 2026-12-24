// The world editor's text fields: a place with coordinates, a lore entry, a rule and a timeline event are saved and come back.
import { test, expect, signInAs } from './support/stack';
import { chooseProject } from './support/project';

test('world notes typed into the fields save and come back', async ({ page, stack }) => {
  test.setTimeout(150_000);
  const sam = await stack.createUser({ label: 'worldfields' });
  const project = await stack.createProject(sam, { title: `Fields ${stack.tag}`, status: 'pre-production' });
  await signInAs(page, sam);
  await page.goto('/studio?tab=production&view=world');
  await chooseProject(page, project.id);
  const world = page.getByRole('group', { name: 'World' });
  const add = (field: ReturnType<typeof world.getByPlaceholder>) => field.locator('xpath=ancestor::div[button][1]').getByRole('button', { name: 'Add' });

  const place = world.getByPlaceholder('Location name');
  await place.fill('Lighthouse', { timeout: 40_000 });
  await add(place).click();
  await world.getByLabel('Lighthouse latitude').fill('45');
  await world.getByLabel('Lighthouse longitude').fill('-60');
  await world.getByLabel('Lore title').fill('The lamp');
  await add(world.getByLabel('Lore title')).click();
  await world.getByLabel('Rule').fill('No boats at night');
  await add(world.getByLabel('Rule')).click();
  await world.getByLabel('When').fill('1964');
  await world.getByLabel('What').fill('The keeper leaves');
  await add(world.getByLabel('What')).click();

  await expect.poll(async () => JSON.stringify((await stack.admin.from('worlds').select('*').eq('project_id', project.id)).data), { timeout: 20_000 }).toContain('The keeper leaves');
  await page.reload();
  await chooseProject(page, project.id);
  await expect(world.getByLabel('Lighthouse latitude')).toHaveValue('45', { timeout: 40_000 });
  await expect(world.getByLabel('Lighthouse longitude')).toHaveValue('-60');
  for (const text of ['The lamp', 'No boats at night', 'The keeper leaves']) await expect(world.getByText(text)).toBeVisible();
});
