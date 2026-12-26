import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';

// BACKLOG 4.14: the table read's speed is kept in the account (profiles.ui_prefs.read_rate). Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const SCRIPT = ['INT. CAVE - NIGHT', '', 'Sam lights a match.', '', 'SAM', 'Who’s there?', ''].join('\n');

test.describe('Table read speed (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('pick a speed in the Sound panel; it is saved to the account and shown again after a reload', async ({ page, stack }) => {
    test.setTimeout(120_000);
    const tag = Date.now().toString(36);
    const user = await stack.createUser({ email: `trs.${tag}@journey.test`, password: PASSWORD, username: `trs${tag}` });
    const project = (await stack.admin.from('projects').insert({ title: `Speed ${tag}`, creator_id: user.id }).select('id').single()).data!.id;
    const script = (await stack.admin.from('scripts').insert({ title: 'Speed', content: SCRIPT, project_id: project, created_by: user.id, last_edited_by: user.id }).select('id').single()).data!.id;
    try {
      await signInAs(page, { email: `trs.${tag}@journey.test`, password: PASSWORD });
      // A headless browser has no speech engine, so "Play table read" is disabled; a stand-in that takes the lines (as sound-desktop.spec does).
      await page.addInitScript(() => {
        Object.defineProperty(window, 'speechSynthesis', { value: { speak() {}, cancel() {}, pause() {}, resume() {}, getVoices: () => [] }, configurable: true });
      });
      await page.goto(`/editor?view=write&script=${script}`);
      await page.getByRole('tab', { name: 'Sound' }).click();
      const speed = page.getByRole('combobox', { name: 'Table read speed' });
      await expect(speed).toHaveValue('1', { timeout: 30_000 });
      await speed.selectOption('1.5');
      await expect(page.getByText('Saved times are scaled to normal speed.')).toBeVisible();
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/table-read-speed.png` });
      await expect.poll(async () => (await stack.admin.from('profiles').select('ui_prefs').eq('id', user.id).single()).data?.ui_prefs?.read_rate).toBe(1.5);
      // A scene on loop says so and stops again.
      await page.getByRole('button', { name: 'Loop this scene' }).click();
      await expect(page.getByRole('button', { name: 'Stop looping' })).toBeVisible();
      await page.getByRole('button', { name: 'Stop looping' }).click();
      await expect(page.getByRole('button', { name: 'Loop this scene' })).toBeVisible();
      // A note made while the table read plays lands on the line being read, as a margin note on the script.
      await page.getByRole('button', { name: 'Play table read' }).click();
      const noteField = page.getByRole('textbox', { name: 'Note on the line being read' });
      await noteField.fill('Slower here');
      await page.getByRole('button', { name: 'Add note' }).click();
      await expect.poll(async () => (await stack.admin.from('script_annotations').select('type, text').eq('script_id', script)).data).toEqual([{ type: 'note', text: 'Slower here' }]);
      await page.getByRole('button', { name: 'Stop table read' }).click({ timeout: 5000 }).catch(() => {});
      // A bookmark on the scene is kept with the script, listed after a reload, and removed again.
      await page.getByRole('button', { name: /Bookmark this scene/ }).click();
      await expect.poll(async () => (await stack.admin.from('script_metadata').select('read_bookmarks').eq('script_id', script).maybeSingle()).data?.read_bookmarks).toEqual([{ line: 0, label: 'Scene 1' }]);
      await page.reload();
      await page.getByRole('tab', { name: 'Sound' }).click();
      await expect(page.getByRole('combobox', { name: 'Table read speed' })).toHaveValue('1.5', { timeout: 30_000 });
      await expect(page.getByRole('list', { name: 'Table read bookmarks' }).getByText('Scene 1')).toBeVisible();
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/table-read-bookmarks.png` });
      await page.getByRole('button', { name: 'Remove the bookmark Scene 1' }).click();
      await expect.poll(async () => (await stack.admin.from('script_metadata').select('read_bookmarks').eq('script_id', script).maybeSingle()).data?.read_bookmarks).toEqual([]);
    } finally {
      await stack.admin.from('scripts').delete().eq('project_id', project);
      await stack.admin.from('projects').delete().eq('id', project);
    }
  });
});
