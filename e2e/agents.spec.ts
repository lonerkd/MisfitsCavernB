import { test, expect, stackEnabled, stackSkipReason, signInAs, type QaUser } from './support/stack';

// Settings › Agents and Project › Agents (BACKLOG 3.88 slice 10; build pack 10-13, 1.7). Sam makes an agent, copies its
// token once, sees it listed by its prefix only, and after a reload the token is nowhere on the page; Sam grants it a
// scope on a seeded project; Jordan's own agent shows on Sam's Project › Agents; Sam switches agents off and back, then
// revokes that agent and its row reads Revoked. Seeded throwaway accounts only. The `agents` flag is on locally.
// Opt-in: E2E_LOCAL_STACK=1.
test.describe.serial('Agents (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let sam: QaUser;
  let jordan: QaUser;
  let projectId = '';
  const title = `Agents ${Date.now().toString(36)}`;

  test.beforeAll(async ({ stack }) => {
    sam = await stack.createUser({ label: 'agts' });
    jordan = await stack.createUser({ label: 'agtj' });
    projectId = (await stack.createProject(sam, { title })).id;
    expect((await stack.admin.from('project_crew').insert({ project_id: projectId, user_id: jordan.id, role: 'contributor', status: 'confirmed' })).error).toBeNull();
  });
  test.afterAll(async ({ stack }) => { await stack.cleanup(); });

  test('Sam makes an agent, sees its token once, and grants it a scope', async ({ page, context }) => {
    test.setTimeout(120_000);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await signInAs(page, sam);
    await page.goto('/settings');
    const section = page.locator('#settings-agents');
    await expect(section.getByRole('heading', { name: 'Agents' })).toBeVisible();
    await section.getByLabel('Name').fill('Test agent');
    await section.getByRole('button', { name: 'Create agent' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('This is the only time the token is shown.')).toBeVisible();
    const token = await dialog.getByLabel('Token', { exact: true }).inputValue();
    expect(token).toMatch(/^cav_[a-z0-9]{8}_[A-Za-z0-9_-]{43}$/);
    await dialog.getByRole('button', { name: 'Copy', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(token);
    expect(page.url()).not.toContain(token);
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const prefix = token.slice(0, 12);
    const row = section.getByRole('listitem').filter({ hasText: 'Test agent' });
    await expect(row.getByText(`${prefix}…`)).toBeVisible();
    await expect(row.getByText('Live')).toBeVisible();
    expect(await page.content()).not.toContain(token);

    await page.reload();
    await expect(page.locator('#settings-agents').getByText(`${prefix}…`)).toBeVisible();
    expect(await page.content()).not.toContain(token);

    const again = page.locator('#settings-agents').getByRole('listitem').filter({ hasText: 'Test agent' });
    await again.getByRole('button', { name: 'Projects' }).click();
    await again.getByLabel('Add a project').selectOption({ label: title });
    const scope = again.getByRole('switch', { name: 'Read things and links' });
    await expect(scope).toBeEnabled();
    await scope.click();
    await expect(scope).toHaveAttribute('aria-checked', 'true');
    // Sam made the project, so Sam may let changes apply directly; the switch is there and off.
    await expect(again.getByRole('switch', { name: `Apply directly on ${title}` })).toHaveAttribute('aria-checked', 'false');
  });

  test('Jordan’s agent shows on Sam’s Project › Agents, and Off and back work', async ({ page, browser }) => {
    test.setTimeout(120_000);
    // Jordan makes an agent and grants it through the API, as Settings › Agents would, with Jordan's own session.
    const jctx = await browser.newContext();
    const jpage = await jctx.newPage();
    await signInAs(jpage, jordan);
    const made = await jpage.request.post('/api/v1/agents', { data: { name: 'Jordan bot', kind: 'api', days: 7 } });
    expect(made.status()).toBe(201);
    const { id } = await made.json() as { id: string };
    const granted = await jpage.request.put(`/api/v1/agents/${id}/grants`, { data: { project_id: projectId, scope: 'items.read' } });
    expect(granted.status()).toBe(200);
    await jctx.close();

    await signInAs(page, sam);
    await page.goto(`/projects/${projectId}`);
    const panel = page.getByRole('region', { name: 'Agents on this project' });
    await expect(panel.getByRole('button', { name: 'Members’ agents (default)' })).toBeVisible();
    const row = panel.getByRole('listitem').filter({ hasText: 'Jordan bot' });
    await expect(row).toContainText(jordan.username);
    await expect(row).toContainText('Read things and links');
    await expect(row).toContainText('Review first');

    await panel.getByRole('button', { name: 'Off', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Off', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByText('Agents stop on their next request.')).toBeVisible();
    await page.reload();
    const after = page.getByRole('region', { name: 'Agents on this project' });
    await expect(after.getByRole('button', { name: 'Off', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await after.getByRole('button', { name: 'Members’ agents', exact: true }).click();
    await expect(after.getByRole('button', { name: 'Members’ agents', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(after.getByText(/\(default\)/)).toHaveCount(0);
  });

  test('Sam revokes the agent with the confirm, and its row reads Revoked', async ({ page }) => {
    await signInAs(page, sam);
    await page.goto('/settings');
    const row = page.locator('#settings-agents').getByRole('listitem').filter({ hasText: 'Test agent' });
    await row.getByRole('button', { name: 'Revoke' }).click();
    const ask = page.getByRole('alertdialog');
    await expect(ask).toContainText('Revoke Test agent?');
    await ask.getByRole('button', { name: 'Revoke' }).click();
    await expect(row.getByText('Revoked')).toBeVisible();
    await expect(row.getByRole('button', { name: 'Revoke' })).toHaveCount(0);
    // On a phone the section fits its width.
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});
