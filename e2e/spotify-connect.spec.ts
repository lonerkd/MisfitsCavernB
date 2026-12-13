import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// "Connect Spotify" on a site Spotify can't send anyone back to (a local or
// preview address) must say why, here — not fail silently, and not walk the
// person to Spotify's own red "Invalid redirect URI" page. The redirect rules
// themselves are unit-tested (lib/spotify/redirect.test.ts). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Spotify connect (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  const me = { id: '', email: `sp.${TAG}@journey.test` };
  let projectId = '';

  test.beforeAll(async ({ stack }) => {
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `sp${TAG}` })).id;
    // Sound is a Library section now: it opens inside a project's Studio.
    projectId = (await stack.admin.from('projects').insert({ title: `Sound ${TAG}`, creator_id: me.id, status: 'development' }).select('id').single()).data!.id;
  });

  test.afterAll(async ({ stack }) => {
    if (projectId) await stack.admin.from('projects').delete().eq('id', projectId);
  });

  test('says why it can’t connect, and stays on the site', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email: me.email, password: PASSWORD });

    await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=search`);
    // Before consent, the deal is stated: Premium plays full songs in the app, Free hears previews.
    await expect(page.getByText(/Premium plays full songs in the app; a Free account hears previews/)).toBeVisible({ timeout: 20_000 });
    // Unconfigured, there is no dead Connect button: the setup stands in the
    // card (client id + the exact redirect URI to register). Configured on an
    // address Spotify can't send anyone back to, the tap says why here.
    const setup = page.getByText(/NEXT_PUBLIC_SPOTIFY_CLIENT_ID/);
    if (await setup.isVisible().catch(() => false)) {
      await expect(setup).toBeVisible();
      await expect(page.getByText(/\/auth\/spotify-callback/)).toBeVisible();
      await expect(page.getByRole('button', { name: /Connect Spotify/ })).toHaveCount(0);
    } else {
      await page.getByRole('button', { name: /Connect Spotify/ }).first().click();
      await expect(page.getByText(/Spotify no longer accepts|Spotify can only send you back/)).toBeVisible({ timeout: 10_000 });
    }
    expect(new URL(page.url()).hostname).not.toContain('spotify.com');
  });

  test('the old world page lands on Story § World, project open, param stripped', async ({ page }) => {
    test.setTimeout(90_000);
    await signInAs(page, { email: me.email, password: PASSWORD });

    await page.goto(`/projects/${projectId}/world`);
    // The proxy redirects with ?project=, the Studio opens that project and
    // takes the param back out of the address.
    await expect(page).toHaveURL(/\/studio\?tab=story&view=world$/);
    await expect(page.getByRole('tab', { name: 'World' })).toHaveAttribute('aria-selected', 'true', { timeout: 20_000 });
  });
});
