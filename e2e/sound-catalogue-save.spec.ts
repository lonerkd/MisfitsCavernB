import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// 3.82: a song found without Spotify is saved to the project and shows in the Library as a song that opens its page.
// The catalogue answer is stubbed (no call to Apple or Deezer). At 1440 and 390 px. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const PAGE = 'https://music.apple.com/us/album/night-drive/1';

test.describe('Save a catalogue song (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  let admin: SupabaseClient;
  const email = `catsave.${TAG}@journey.test`;
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `catsave${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Catalogue ${TAG}`, creator_id: userId }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('project_audio_references').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  for (const [name, width, height] of [['desktop', 1440, 900], ['phone', 390, 844]] as const) {
    test(`search, save, and see it in the library (${name})`, async ({ browser }) => {
      test.setTimeout(150_000);
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 });
      const page = await ctx.newPage();
      await page.route('**/api/music/search*', (r) => r.fulfill({ json: { tracks: [{ id: 't1', title: 'Night Drive', artist: 'Ada', album: 'Roads', artwork: null, previewUrl: null, pageUrl: PAGE, durationMs: 181000, source: 'apple' }], source: 'apple' } }));
      await signInAs(page, { email, password: PASSWORD });
      await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=search`);
      await page.getByRole('textbox').first().fill('night drive');
      await page.getByRole('button', { name: 'Search', exact: true }).click();
      await expect(page.getByText('Night Drive').first()).toBeVisible({ timeout: 30_000 });
      await page.getByRole('button', { name: 'Save Night Drive to the project' }).click();
      await expect(page.getByRole('button', { name: 'Save Night Drive to the project' })).toHaveText('Saved');
      await expect.poll(async () => (await admin.from('project_audio_references').select('uri, reference_type').eq('project_id', projectId)).data?.length ?? 0, { timeout: 15_000 }).toBeGreaterThan(0);
      const row = (await admin.from('project_audio_references').select('uri, reference_type').eq('project_id', projectId)).data![0];
      expect(row).toEqual({ uri: PAGE, reference_type: 'catalogue' });
      await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=library`);
      await expect(page.getByText('Night Drive').first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText('Ada · Roads').first()).toBeVisible();
      await page.screenshot({ path: `catalogue-${name}.png` });
      await ctx.close();
      await admin.from('project_audio_references').delete().eq('project_id', projectId);
    });
  }
});
