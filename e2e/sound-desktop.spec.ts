import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';

// The Sound rooms (Library § Sound) on a desktop screen, against a local stack: the three rooms switch and the address
// names the open one, and the scenes timeline is driven by mouse and keyboard. The phone layout is sound-phone.spec.ts.
// No Spotify token is set, so Search asks to connect. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = [
  'INT. HARBOUR - DAY', '', 'Gulls over the boats.', '',
  'EXT. PIER - DUSK', '', 'Maya walks the planks.', '',
  'INT. CABIN - NIGHT', '', 'A lamp, a map, a cold cup.', '',
].join('\n');

test.describe('The Sound rooms on a desktop (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 1440, height: 900 } });

  let admin: SupabaseClient;
  const email = `sounddesk.${TAG}@journey.test`;
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const userId = (await stack.createUser({ email, password: PASSWORD, username: `sounddesk${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Sound desk ${TAG}`, creator_id: userId }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Harbour', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('the rooms switch, and the scenes timeline answers the mouse and the keyboard', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email, password: PASSWORD });
    // The editor indexes the script's scenes into the scenes table; the Sound room reads them from there.
    await page.goto(`/editor?view=write&script=${scriptId}`);
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 30_000 });
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('script_id', scriptId).is('removed_at', null)).data?.length, { timeout: 30_000 }).toBe(3);

    await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=scenes`);
    const rooms = page.getByRole('tablist', { name: 'Sound rooms' });
    const timeline = page.getByRole('group', { name: 'Scenes timeline' });
    await expect(timeline).toBeVisible({ timeout: 30_000 });
    await expect(rooms.getByRole('tab', { name: 'scenes' })).toHaveAttribute('aria-selected', 'true');

    const blocks = timeline.locator('button[aria-pressed]');
    await expect(blocks).toHaveCount(3);
    await blocks.first().click();
    await expect(blocks.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('region', { name: 'Scene 1' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(blocks.nth(1)).toBeFocused();

    await rooms.getByRole('tab', { name: 'library' }).click();
    await expect(page).toHaveURL(/sound=library/);
    await expect(page.getByRole('heading', { name: 'The library is empty' })).toBeVisible({ timeout: 30_000 });
    await expect(timeline).toBeHidden();
    const filters = page.getByRole('group', { name: 'Filter the library' });
    await expect(filters.getByRole('searchbox', { name: 'Search the library' })).toBeVisible();
    for (const name of ['Kind', 'Role', 'Scene']) await expect(filters.getByRole('combobox', { name })).toBeVisible();
    if (process.env.SHOTS) await filters.screenshot({ path: `${process.env.SHOTS}/sound-library-filters.png` });

    await rooms.getByRole('tab', { name: 'search' }).click();
    await expect(page).toHaveURL(/sound=search/);
    await expect(page.getByText(/Connect Spotify to search music/)).toBeVisible();

    await rooms.getByRole('tab', { name: 'scenes' }).click();
    await expect(page).toHaveURL(/sound=scenes/);
    await expect(blocks).toHaveCount(3);
  });

  test('"Read from here" on a scene reads the script aloud from that scene', async ({ page }) => {
    test.setTimeout(150_000);
    // A headless browser has no voices: record what would be said.
    await page.addInitScript(() => {
      const said: string[] = [];
      Object.assign(window, { __said: said });
      Object.defineProperty(window, 'speechSynthesis', { value: { speak: (u: { text: string }) => { said.push(u.text); }, cancel() {}, pause() {}, resume() {}, getVoices: () => [] } });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(public text: string) {} } });
    });
    await signInAs(page, { email, password: PASSWORD });
    await page.goto(`/editor?view=write&script=${scriptId}`);
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('script_id', scriptId).is('removed_at', null)).data?.length, { timeout: 30_000 }).toBe(3);
    await page.goto(`/studio?project=${projectId}&tab=library&section=sound&sound=scenes`);
    const blocks = page.getByRole('group', { name: 'Scenes timeline' }).locator('button[aria-pressed]');
    await expect(blocks).toHaveCount(3, { timeout: 30_000 });
    await blocks.nth(1).click();
    await page.getByRole('region', { name: 'Scene 2' }).getByRole('link', { name: 'Read from here' }).click();
    const said = () => page.evaluate(() => (window as unknown as { __said: string[] }).__said);
    await expect.poll(said, { timeout: 30_000 }).toEqual(['EXT. PIER - DUSK']);
    await expect(page.getByRole('region', { name: 'Table read' }).getByRole('button', { name: 'Stop table read' })).toBeVisible();
  });
});
