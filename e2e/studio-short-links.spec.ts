import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// 3.75: the links the suite builds (placeHref) are short paths, /studio/<section>/<tool>, except a link that names a part of a page
// (#anchor), which stays a query address because the path redirect drops a fragment. Both land on the same tool. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Studio short links (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('a short path, and the old query address, open the same place with the anchor kept', async ({ page, stack }) => {
    const email = `short.${TAG}@journey.test`;
    const user = await stack.createUser({ email, password: PASSWORD, username: `short${TAG}` });
    const projectId = (await stack.admin.from('projects').insert({ title: `Short ${TAG}`, creator_id: user.id, status: 'production' }).select('id').single()).data!.id;
    try {
      await signInAs(page, { email, password: PASSWORD });
      // The short path lands on the tool; the query address with an anchor keeps it (links that name a part of a page stay query addresses).
      await page.goto(`/studio/prep/cast?project=${projectId}`);
      await expect(page).toHaveURL(/\/studio\?tab=production&view=cast/);
      await page.goto(`/studio?tab=production&view=cast&project=${projectId}#casting-board`);
      await expect(page).toHaveURL(/view=cast.*#casting-board$/);

      // Pushed from inside the app (a client navigation), a short path opens the same tool.
      await page.goto(`/studio?tab=overview&project=${projectId}`);
      await page.evaluate((id) => (window as unknown as { next: { router: { push: (u: string) => void } } }).next.router.push(`/studio/prep/schedule?project=${id}`), projectId);
      await expect(page).toHaveURL(/view=schedule/, { timeout: 20_000 });
    } finally {
      await stack.admin.from('projects').delete().eq('id', projectId);
    }
  });
});
