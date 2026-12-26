import { test, expect, stackEnabled, stackSkipReason } from './support/stack';
import { chooseProject } from './support/project';

// A link pasted onto the Library's References is kept once per person per project (3.87): the second paste of the
// same address adds nothing and says so. Real browser, local stack, real rows. Opt-in: E2E_LOCAL_STACK=1.
test.describe('Library paste keeps a link once (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('the same pasted link is not added twice', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const me = await stack.createUser({ label: 'paste-once' });
    const projectId = (await stack.createProject(me, { title: `Paste ${stack.tag}`, status: 'pre-production' })).id;
    const url = `https://example.com/kept-${stack.tag}`;
    const kept = async () => (await stack.admin.from('intake_items').select('key').eq('project_id', projectId).eq('user_id', me.id)).data?.length ?? 0;
    const items = async () => (await stack.admin.from('media').select('id').eq('project_id', projectId)).data?.length ?? 0;
    const paste = () => page.evaluate((text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, url);

    await stack.signIn(page, me);
    await page.goto('/studio?tab=library');
    await chooseProject(page, projectId);
    await expect(page.getByText(/paste an image or a link/i).first()).toBeVisible({ timeout: 20_000 });

    await paste();
    await expect(page.getByText('Kept in References')).toBeVisible({ timeout: 20_000 });
    await expect.poll(kept, { timeout: 15_000 }).toBe(1);
    expect(await items()).toBe(1);

    await paste();
    await expect(page.getByText(/Already kept/)).toBeVisible({ timeout: 20_000 });
    expect(await kept()).toBe(1);
    expect(await items()).toBe(1);
  });
});
