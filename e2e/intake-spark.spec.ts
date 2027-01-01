import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import { intakeKey } from '../lib/intake/keys';

// Intake P4b (BACKLOG 3.88): the Sparks panel on the Studio Overview — what was pasted or shared into the
// project (never Capture rows) becomes a spark, a Library reference or a note from there, and dismisses
// and restores. Opt-in: E2E_LOCAL_STACK=1.
const TAG = Date.now().toString(36);
const NOTE = `Foghorn idea ${TAG}`;
const SECOND = `Second spark ${TAG}`;
const LINK = `https://example.com/lighthouse-${TAG}`;
const CAPTURED = `Captured thought ${TAG}`;

test.describe.serial('Sparks panel (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let sam: { id: string; email: string; password: string; username: string };
  let project: { id: string };
  let noteId = '';
  let secondId = '';

  test.beforeAll(async ({ stack }) => {
    sam = await stack.createUser({ label: 'sparks' });
    project = await stack.createProject(sam, { title: `Sparks ${TAG}`, status: 'pre-production' });
    const seed = async (raw: string, source?: string) => {
      const k = (await intakeKey(raw))!;
      const row: Record<string, unknown> = { project_id: project.id, user_id: sam.id, key: k.key, raw: k.raw, flags: k.flags };
      if (source) row.source = source;
      const r = await stack.admin.from('intake_items').insert(row).select('id').single();
      expect(r.error).toBeNull();
      return r.data!.id as string;
    };
    noteId = await seed(NOTE, 'paste');
    await seed(LINK, 'share');
    secondId = await seed(SECOND, 'paste');
    await seed(CAPTURED); // no source named: the gate's default makes it a Capture row, never a spark
  });

  test.afterAll(async ({ stack }) => {
    await stack.admin.from('intake_items').delete().eq('project_id', project.id);
    await stack.admin.from('project_items').delete().eq('project_id', project.id);
    await stack.admin.from('media').delete().eq('project_id', project.id);
    await stack.admin.from('projects').delete().eq('id', project.id);
    if (sam?.id) await stack.admin.auth.admin.deleteUser(sam.id);
  });

  const openPanel = async (page: import('@playwright/test').Page) => {
    await signInAs(page, sam);
    await page.goto('/studio');
    await chooseProject(page, project.id);
    const panel = page.getByTestId('sparks-panel');
    await expect(panel).toBeVisible({ timeout: 30_000 });
    return panel;
  };

  test('lists kept sparks, leaves Capture rows out, and promotes a note to a spark once', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const panel = await openPanel(page);
    await expect(panel).toContainText(NOTE, { timeout: 30_000 });
    await expect(panel).not.toContainText(CAPTURED);

    await panel.getByRole('listitem').filter({ hasText: NOTE }).getByRole('button', { name: /Make spark/i }).click();
    await expect.poll(async () => (await stack.admin.from('project_items').select('id').eq('project_id', project.id).eq('kind', 'spark').eq('created_by', sam.id)).data?.length ?? 0,
      { timeout: 20_000 }).toBe(1);
    await expect.poll(async () => (await stack.admin.from('intake_items').select('state').eq('id', noteId).single()).data?.state,
      { timeout: 20_000 }).toBe('promoted');
    await expect(panel).not.toContainText(NOTE);
  });

  test('a link becomes a reference; dismiss and restore round-trip', async ({ page, stack }) => {
    test.setTimeout(240_000);
    const panel = await openPanel(page);
    await expect(panel).toContainText(LINK, { timeout: 30_000 });

    await panel.getByRole('listitem').filter({ hasText: LINK }).getByRole('button', { name: /Reference/i }).click();
    await expect.poll(async () => (await stack.admin.from('media').select('id').eq('project_id', project.id).eq('external_url', LINK)).data?.length ?? 0,
      { timeout: 20_000 }).toBe(1);

    await panel.getByRole('listitem').filter({ hasText: SECOND }).getByRole('button', { name: 'Dismiss', exact: true }).click();
    await expect.poll(async () => (await stack.admin.from('intake_items').select('state').eq('id', secondId).single()).data?.state,
      { timeout: 20_000 }).toBe('dismissed');

    await panel.getByRole('button', { name: 'Dismissed', exact: true }).click();
    const dismissedRow = panel.getByRole('listitem').filter({ hasText: SECOND });
    await expect(dismissedRow).toBeVisible({ timeout: 20_000 });
    await dismissedRow.getByRole('button', { name: 'Restore' }).click();
    await expect.poll(async () => (await stack.admin.from('intake_items').select('state').eq('id', secondId).single()).data?.state,
      { timeout: 20_000 }).toBe('kept');

    await panel.getByRole('button', { name: 'Kept', exact: true }).click();
    await expect(panel.getByRole('listitem').filter({ hasText: SECOND })).toBeVisible({ timeout: 20_000 });
  });

  test('the promoted spark\'s card traces where it came from', async ({ page }) => {
    test.setTimeout(240_000);
    await signInAs(page, sam);
    await page.goto('/studio');
    await chooseProject(page, project.id);
    await page.getByRole('button', { name: new RegExp(NOTE) }).first().click();
    const card = page.getByRole('dialog').filter({ hasText: NOTE });
    await expect(card).toContainText('Where this came from', { timeout: 30_000 });
    await expect(card).toContainText(/You kept the spark this came from/);
  });
});
