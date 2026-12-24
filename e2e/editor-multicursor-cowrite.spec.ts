import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Wishlist 4.7: several carets survive a co-writer's edit. Sam holds three carets (the end of three "MA" lines); Jordan, in a
// second real browser, types at the top of the script and again at its very end. Sam's three carets stay on their own
// lines at the right letters: the next key types at each, after the text that arrived. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const HEAD = 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n\n';
const BASE = `${HEAD}MA\nMA\nMA`;

test.describe.serial('Several carets and a co-writer (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const people = [
    { id: '', email: `mca.${TAG}@journey.test` },
    { id: '', email: `mcb.${TAG}@journey.test` },
  ];
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const [i, p] of people.entries()) p.id = (await stack.createUser({ email: p.email, password: PASSWORD, username: `mc${i}${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `McCowrite ${TAG}`, creator_id: people[0].id }).select('id').single()).data!.id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: people[1].id, craft: 'Writer', status: 'confirmed' });
    scriptId = (await admin.from('scripts').insert({ title: 'Carets', content: BASE, project_id: projectId, created_by: people[0].id, last_edited_by: people[0].id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
    for (const p of people) if (p.id) await admin.auth.admin.deleteUser(p.id);
  });

  async function writer(browser: Browser, who: number): Promise<{ ctx: BrowserContext; page: Page; script: ReturnType<Page['getByLabel']> }> {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await ctx.newPage();
    await signInAs(page, { email: people[who].email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toBeVisible({ timeout: 30_000 });
    return { ctx, page, script };
  }
  const caretAt = (w: { script: ReturnType<Page['getByLabel']> }, at: number) => w.script.evaluate((el, i) => {
    const t = el as HTMLTextAreaElement;
    t.focus();
    t.setSelectionRange(i, i);
  }, at);

  test('words arriving above and below keep all three carets on their letters', async ({ browser }) => {
    test.setTimeout(180_000);
    const a = await writer(browser, 0);
    const b = await writer(browser, 1);
    try {
      await expect(a.script).toHaveValue(BASE, { timeout: 30_000 });
      await expect(b.script).toHaveValue(BASE, { timeout: 30_000 });

      // Sam: a caret at the end of the first "MA", then one on each line below.
      await caretAt(a, HEAD.length + 2);
      await a.page.keyboard.press('Control+Alt+ArrowDown');
      await a.page.keyboard.press('Control+Alt+ArrowDown');
      await expect(a.page.getByTestId('multi-carets')).toBeVisible();

      // Jordan types at the top.
      await caretAt(b, 0);
      await b.page.keyboard.type('NEW ');
      await expect(a.script).toHaveValue(`NEW ${BASE}`, { timeout: 30_000 });
      await expect(a.page.getByTestId('multi-carets')).toBeVisible();

      // And at the very end.
      await caretAt(b, `NEW ${BASE}`.length);
      await b.page.keyboard.type(' END');
      await expect(a.script).toHaveValue(`NEW ${BASE} END`, { timeout: 30_000 });
      await expect(a.page.getByTestId('multi-carets')).toBeVisible();

      // Sam's next key still types at all three, each after its own "MA" (the last line's caret is before " END").
      await a.page.keyboard.type('Y');
      await expect(a.script).toHaveValue(`NEW ${HEAD}MAY\nMAY\nMAY END`, { timeout: 30_000 });
    } finally {
      await Promise.all([a.ctx.close(), b.ctx.close()]);
    }
  });
});
