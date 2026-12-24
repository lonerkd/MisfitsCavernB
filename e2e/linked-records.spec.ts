import { test, expect, stackEnabled, stackSkipReason, type QaUser } from './support/stack';

// The crew screen and Money count the production records that name a person or a vendor, and open the tool (BACKLOG 3.79).
// Opt-in: E2E_LOCAL_STACK=1 (see e2e/support/stack.ts).

test.describe('Records naming a person or a vendor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let owner: QaUser;
  let crew: QaUser;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    owner = await stack.createUser({ label: 'owner' });
    crew = await stack.createUser({ label: 'crew' });
    projectId = (await stack.createProject(owner, { status: 'production' })).id;
    await stack.insert('project_crew', { project_id: projectId, user_id: crew.id, craft: 'Gaffer', status: 'confirmed' });
    const vendor = await stack.insert('vendors', { project_id: projectId, name: `Lens House ${stack.tag}` });
    await stack.insert('production_records', { project_id: projectId, kind: 'safety', item_id: 's1', person_id: crew.id, data: { hazard: 'Cables', owner: crew.username, severity: 'medium', status: 'identified' }, created_by: owner.id });
    await stack.insert('production_records', { project_id: projectId, kind: 'purchaseOrders', item_id: 'p1', vendor_id: (vendor as { id: string }).id, data: { poNumber: 'PO-7', vendor: 'Lens House', amount: '100', status: 'draft' }, created_by: owner.id });
  });

  test('each count opens its tool', async ({ page, stack }) => {
    test.setTimeout(120_000);
    await stack.signIn(page, owner);

    await page.goto(`/studio?project=${projectId}&tab=production&view=crew`);
    await page.getByRole('button', { name: `Open Safety: 1 record naming ${crew.username}` }).click({ timeout: 30_000 });
    await expect(page.getByText('Cables').first()).toBeVisible({ timeout: 20_000 });

    await page.goto(`/studio?project=${projectId}&tab=production&view=money`);
    await page.getByRole('button', { name: `Open Purchase orders: 1 record naming Lens House ${stack.tag}` }).click({ timeout: 30_000 });
    await expect(page.getByText('PO-7').first()).toBeVisible({ timeout: 20_000 });
  });
});
