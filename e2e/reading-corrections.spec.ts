import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { SupabaseClient } from '@supabase/supabase-js';
import { castOfScene } from './support/cast';

// The deep brain, B8: a person tells the reader a name is not a character; it is
// remembered for the project, the reader obeys it (the Bible, the scene's cast),
// and it can be taken back. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
// The Fountain rule: an ALL-CAPS line over prose is a cue. DARKNESS is not a person.
const SCRIPT = 'INT. ROOM - DAY\n\nDARKNESS\nMaya waits.\n\nMAYA\nHello.\n';

test.describe.serial('Telling the reader what a name is (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const me = { id: '', email: `rc.${TAG}@journey.test` };
  let projectId = '';
  let scriptId = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    me.id = (await stack.createUser({ email: me.email, password: PASSWORD, username: `rc${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Corrections ${TAG}`, creator_id: me.id }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Dark', content: SCRIPT, project_id: projectId, created_by: me.id, last_edited_by: me.id }).select('id').single()).data!.id;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('created_by', me.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  const castList = async () => {
    const first = (await admin.from('scenes').select('id').eq('script_id', scriptId).is('removed_at', null).order('ordinal').limit(1).single()).data;
    return first ? castOfScene(admin, first.id) : null;
  };

  test('not a character: it leaves the Bible and the scene’s cast, is remembered, and can be taken back', async ({ page }) => {
    test.setTimeout(150_000);
    await signInAs(page, { email: me.email, password: PASSWORD });
    await page.goto('/studio');
    await chooseProject(page, projectId);
    await page.goto(`/editor?view=write&script=${scriptId}`);
    const script = page.getByRole('textbox', { name: 'Script', exact: true });
    await expect(script).toHaveValue(SCRIPT, { timeout: 30_000 });

    // As written, the reader takes DARKNESS for a speaker, and the scene says so.
    await expect.poll(castList, { timeout: 30_000 }).toContain('DARKNESS');
    await page.getByRole('button', { name: 'More tools' }).click();
    await page.getByRole('menuitem', { name: 'Character bible' }).click();
    await page.getByRole('button', { name: /^DARKNESS/ }).click();
    await page.getByRole('button', { name: 'Not a character' }).click();

    // Obeyed at once: gone from the Bible's list, listed as not read as a character, scene cast corrected.
    await expect(page.getByRole('button', { name: /^DARKNESS/ })).toHaveCount(0);
    const rejected = page.getByLabel('Names not read as characters');
    await expect(rejected).toContainText('DARKNESS');
    await expect.poll(castList, { timeout: 30_000 }).toBe('MAYA');
    expect((await admin.from('reading_corrections').select('kind, name').eq('project_id', projectId)).data).toEqual([{ kind: 'not_character', name: 'DARKNESS' }]);
    await expect(script).toHaveValue(SCRIPT); // the script itself is never touched

    // Remembered: a fresh load of the editor reads it the same way.
    await page.reload();
    await expect(script).toHaveValue(SCRIPT, { timeout: 30_000 });
    await page.getByRole('button', { name: 'More tools' }).click();
    await page.getByRole('menuitem', { name: 'Character bible' }).click();
    await expect(page.getByLabel('Names not read as characters')).toContainText('DARKNESS');
    await expect(page.getByRole('button', { name: /^DARKNESS/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^MAYA/ })).toBeVisible();

    // Taken back: read as before.
    await page.getByRole('button', { name: 'Read DARKNESS as a character again' }).click();
    await expect(page.getByRole('button', { name: /^DARKNESS/ })).toBeVisible();
    await expect.poll(castList, { timeout: 30_000 }).toContain('DARKNESS');
    expect((await admin.from('reading_corrections').select('id').eq('project_id', projectId)).data).toEqual([]);
  });
});
