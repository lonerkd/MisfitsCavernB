import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Browser, Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The role tools link to the film graph (2026-11-08): a crew member links a camera report to a real scene, the scene is
// renumbered, and the record shows the new number (the link, not the typed text, is the truth). Costumes link a character,
// and a scene that is not written yet stays a label. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Records linked to the film graph (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `rl-owner.${TAG}@journey.test`, name: `rlowner${TAG}` };
  const crew = { id: '', email: `rl-crew.${TAG}@journey.test`, name: `rlcrew${TAG}` };
  // Crew save only in their own department's tools: Costumes are the wardrobe department's, the Camera report the camera crew's.
  const wardrobe = { id: '', email: `rl-ward.${TAG}@journey.test`, name: `rlward${TAG}` };
  let projectId: string;
  let sceneId: string;

  const signIn = async (browser: Browser, who: typeof owner) => {
    const page = await (await browser.newContext()).newPage();
    await signInAs(page, { email: who.email, password: PASSWORD });
    return page;
  };

  const openTool = async (page: Page, tool: string) => {
    await page.goto('/studio?tab=production');
    const picker = page.getByLabel('Active project');
    await picker.waitFor();
    if ((await picker.inputValue()) !== projectId) await picker.selectOption(projectId);
    // The tool list opens on a press (BACKLOG 3.47): open it, then pick the tool.
    const all = page.getByRole('button', { name: /^All tools/ });
    await all.waitFor();
    if ((await all.getAttribute('aria-expanded')) === 'false') await all.click();
    await page.getByText(tool, { exact: true }).first().click();
  };

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const who of [owner, crew, wardrobe]) {
      const data = await stack.createUser({ email: who.email, password: PASSWORD, username: who.name });
      who.id = data.id;
    }
    // In production: the Camera report is an On set tool and stays locked until the project reaches the shoot (the lock screen).
    projectId = (await admin.from('projects').insert({ title: `Links ${TAG}`, creator_id: owner.id, status: 'production' }).select('id').single()).data!.id;
    const crewRow = await admin.from('project_crew').insert({ project_id: projectId, user_id: crew.id, craft: 'Camera operator', role: 'contributor', status: 'confirmed' });
    if (crewRow.error) throw crewRow.error;
    const wardRow = await admin.from('project_crew').insert({ project_id: projectId, user_id: wardrobe.id, craft: 'Costume designer', role: 'contributor', status: 'confirmed' });
    if (wardRow.error) throw wardRow.error;
    const script = await admin.from('scripts').insert({ title: 'Pier', content: 'INT. KITCHEN - DAY\n\nMAYA\nHi.\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single();
    if (script.error) throw script.error;
    const scene = await admin.from('scenes').insert({ project_id: projectId, script_id: script.data.id, scene_number: 1, heading: 'INT. KITCHEN - DAY', title: 'KITCHEN', ordinal: 0 }).select('id').single();
    if (scene.error) throw scene.error;
    sceneId = scene.data.id;
    const character = await admin.from('characters').insert([{ project_id: projectId, name: 'MAYA' }, { project_id: projectId, name: 'ELI' }]);
    if (character.error) throw character.error;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('crew link a camera report to a scene; renumbering the scene shows in the record', async ({ browser }) => {
    await admin.from('projects').update({ status: 'production' }).eq('id', projectId);
    const page = await signIn(browser, crew);
    await openTool(page, 'Camera report');
    await page.getByLabel('Scene: add a scene').selectOption(sceneId);
    await page.getByLabel('Shot', { exact: true }).fill('A1');
    // The island's pill floats over the bottom of the form: click without a pointer, as a keyboard press would.
    await page.getByRole('button', { name: /^(add|log)$/i }).dispatchEvent('click');
    // The saved record's chip is in a list item; the form's own scene chip also reads "Sc 1".
    await expect(page.getByRole('listitem').getByText('Sc 1', { exact: true })).toBeVisible();

    // The page shows the record from its own state at once; the row lands a moment later, so wait for it rather than read it straight away.
    const stored = () => admin.from('production_records').select('scene_ids, data').eq('project_id', projectId).eq('kind', 'cameraReports').maybeSingle();
    await expect.poll(async () => (await stored()).data?.scene_ids, { timeout: 10_000 }).toEqual([sceneId]);
    expect((await stored()).data?.data).toMatchObject({ scene: '1' });

    // A scene is added before it in the script: the Studio's sync renumbers the kitchen to 2, and the record follows the link,
    // not the typed "1".
    await admin.from('scripts').update({ content: 'INT. HALL - DAY\n\nSomeone waits.\n\nINT. KITCHEN - DAY\n\nMAYA\nHi.\n' }).eq('project_id', projectId);
    await page.reload();
    await page.getByLabel('Active project').waitFor();
    await page.getByText('Camera report', { exact: true }).first().click();
    await expect(page.getByText('Sc 2', { exact: true })).toBeVisible();
    const still = await admin.from('production_records').select('scene_ids').eq('project_id', projectId).eq('kind', 'cameraReports').single();
    expect(still.data?.scene_ids).toEqual([sceneId]);

    // The scene's card on the Scenes tab counts the record.
    await page.goto('/studio?tab=scenes');
    await page.getByLabel('Active project').waitFor();
    await expect(page.getByTitle(/1 camera report/i).first()).toBeVisible();
  });

  test('a scene not written yet stays a label with no link, and Costumes link a real character', async ({ browser }) => {
    // Costumes belong to prep: opened in a project in pre-production (a project in production re-renders this form under the spec).
    await admin.from('projects').update({ status: 'pre-production' }).eq('id', projectId);
    const page = await signIn(browser, wardrobe);
    await openTool(page, 'Costumes');
    await page.getByLabel('Scene: add a scene').selectOption('__other__');
    await page.getByLabel('Scene (typed)').fill('40 (reshoot)');
    await page.getByRole('combobox', { name: 'Character' }).selectOption({ label: 'MAYA' });
    await page.getByRole('button', { name: /^(add|log)$/i }).dispatchEvent('click');
    await expect(page.getByText('Sc 40 (reshoot)')).toBeVisible();
    const stored = await admin.from('production_records').select('scene_ids, character_id').eq('project_id', projectId).eq('kind', 'costumes').single();
    expect(stored.data?.scene_ids).toEqual([]);
    expect(stored.data?.character_id).not.toBeNull();
  });

  test('a look for a scene its character is not in is flagged (a note, never a change)', async ({ browser }) => {
    // Costumes belong to prep: opened in a project in pre-production (a project in production re-renders this form under the spec).
    await admin.from('projects').update({ status: 'pre-production' }).eq('id', projectId);
    const page = await signIn(browser, wardrobe);
    await openTool(page, 'Costumes');
    await page.getByLabel('Scene: add a scene').selectOption(sceneId);
    await page.getByRole('combobox', { name: 'Character' }).selectOption({ label: 'ELI' });
    await page.getByRole('button', { name: /^(add|log)$/i }).dispatchEvent('click');
    // MAYA speaks in the kitchen scene; ELI does not appear in it.
    await expect(page.getByRole('note').filter({ hasText: /ELI is not in scene/ })).toBeVisible();
  });
});
