import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client as Pg } from 'pg';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The shoot packaged for the editor, in a real browser against a local stack: the selected take of each shot, what is missing (a shot with no
// selected take, no sound report, a card not verified), and the package turning ready once the crew fix it. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function axeViolations(page: Page): Promise<string[]> {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 140)}`).join(' | ')}`);
  });
}


test.describe('Package for the editor (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let dbUrl = '';
  const owner = { id: '', email: `ep-owner.${TAG}@journey.test` };
  let projectId = '';
  let sceneId = '';
  let shotB = '';
  const editor = { id: '', email: '', username: '' };
  const crew = { id: '', email: '', username: '' };
  const rec = (kind: string, item_id: string, data: Record<string, unknown>) => ({ project_id: projectId, kind, item_id, data, created_by: owner.id });

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    dbUrl = stack.dbUrl;
    owner.id = (await stack.createUser({ email: owner.email, password: PASSWORD, username: `epowner${TAG}` })).id;
    projectId = (await admin.from('projects').insert({ title: `Package ${TAG}`, creator_id: owner.id, status: 'production' }).select('id').single()).data!.id;
    editor.email = `ep-editor.${TAG}@journey.test`;
    editor.username = `epeditor${TAG}`;
    editor.id = (await stack.createUser({ email: editor.email, password: PASSWORD, username: editor.username })).id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: editor.id, craft: 'Editor', status: 'confirmed' });
    // A plain crew member (not a lead or contributor): a non-shaper, who sees only their own receipt.
    crew.email = `ep-crew.${TAG}@journey.test`;
    crew.username = `epcrew${TAG}`;
    crew.id = (await stack.createUser({ email: crew.email, password: PASSWORD, username: crew.username })).id;
    const crewRow = await admin.from('project_crew').insert({ project_id: projectId, user_id: crew.id, craft: 'Editor', role: 'viewer', status: 'confirmed' });
    expect(crewRow.error).toBeNull();
    const scriptId = (await admin.from('scripts').insert({ title: 'Package', content: 'INT. KITCHEN - DAY\n', project_id: projectId, created_by: owner.id, last_edited_by: owner.id }).select('id').single()).data!.id;
    sceneId = (await admin.from('scenes').insert({ project_id: projectId, script_id: scriptId, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - DAY', heading: 'INT. KITCHEN - DAY', shoot_day: 1 }).select('id').single()).data!.id;
    const shots = (await admin.from('shots').insert([{ project_id: projectId, scene_id: sceneId, shot_number: '1A' }, { project_id: projectId, scene_id: sceneId, shot_number: '1B' }]).select('id, shot_number')).data!;
    const a = shots.find((x: { shot_number: string }) => x.shot_number === '1A')!.id;
    const b = shots.find((x: { shot_number: string }) => x.shot_number === '1B')!.id;
    await admin.from('production_records').insert([
      rec('scriptNotes', 'n1', { scene_ids: [sceneId], scene: '1', shot_id: a, take: 'T1', slate: 'A-1', lens: '35mm', notes: '', circle: true, from_line: 1, to_line: 3 }),
      rec('scriptNotes', 'n2', { scene_ids: [sceneId], scene: '1', shot_id: b, take: 'T3', slate: 'B-1', lens: '50mm', notes: '', circle: false }),
      rec('cameraReports', 'c1', { scene_ids: [sceneId], scene: '1', shot: '1A', lens: '35mm', tStop: '2.8', filter: '', camera: 'A', media: 'A001', notes: '' }),
      rec('mediaOffloads', 'o1', { card: 'A001', camera: 'A', size: '64', checksum: 'x', destination: 'Drive 1', status: 'pending' }),
    ]);
    shotB = b;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
    if (editor.id) await admin.auth.admin.deleteUser(editor.id);
    if (crew.id) await admin.auth.admin.deleteUser(crew.id);
  });

  const signIn = async (page: Page) => {
    await signInAs(page, { email: owner.email, password: PASSWORD });
  };
  const open = async (page: Page) => {
    await page.goto('/studio?tab=post&view=editorial');
    await chooseProject(page, projectId, { timeout: 30_000 });
    return page.getByRole('region', { name: 'Package for the editor' });
  };

  test('the package names the take to use and what is missing, and turns ready once it is fixed', async ({ page }) => {
    test.setTimeout(180_000);
    await signIn(page);
    let panel = await open(page);
    await expect(panel).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByRole('list', { name: 'Scenes in the package' })).toContainText('1A: use take T1 (A-1) · lines 1–3');
    await expect(panel.getByRole('list', { name: 'Scenes in the package' })).toContainText('1B: none selected');
    const missing = panel.getByRole('list', { name: 'Not ready' });
    await expect(missing).toContainText('Scene 1, shot 1B: 1 take logged, none selected.');
    await expect(missing).toContainText('Scene 1: takes are logged but there is no sound report.');
    await expect(missing).toContainText('1 card is not verified yet: A001.');
    await expect(panel.getByRole('status')).toContainText('3 things the editor cannot use yet');
    await expect(panel.getByRole('button', { name: /Print suite: the editor/ })).toBeVisible();

    // The crew fix it: the take is circled, sound is reported, the card is verified.
    await admin.from('production_records').update({ data: { scene_ids: [sceneId], scene: '1', shot_id: shotB, take: 'T3', slate: 'B-1', lens: '50mm', notes: '', circle: true } }).eq('project_id', projectId).eq('item_id', 'n2');
    await admin.from('production_records').insert({ project_id: projectId, kind: 'soundReports', item_id: 's1', data: { scene_ids: [sceneId], scene: '1', take: 'T1', mic: 'Boom', wildTrack: 'no', roomTone: 'yes', notes: 'Clean' }, created_by: owner.id });
    await admin.from('production_records').update({ data: { card: 'A001', camera: 'A', size: '64', checksum: 'x', destination: 'Drive 1', status: 'verified' } }).eq('project_id', projectId).eq('item_id', 'o1');
    await page.reload();
    panel = await open(page);
    await expect(panel.getByRole('status')).toContainText('Everything logged is ready for editorial.', { timeout: 30_000 });
    await expect(panel.getByRole('list', { name: 'Not ready' })).toHaveCount(0);
    await expect(panel).toContainText('room tone');
    expect(await axeViolations(page)).toEqual([]);
  });

  test('sending stamps numbered packages and the editor acknowledges the latest', async ({ page, browser }) => {
    test.setTimeout(240_000);
    await signIn(page);
    const panel = await open(page);
    await expect(panel).toBeVisible({ timeout: 30_000 });
    const packages = async () => ((await admin.from('production_records').select('id, data').eq('project_id', projectId).eq('kind', 'editorial')).data ?? [])
      .map((r) => r.data as { item?: string }).filter((d) => d?.item?.startsWith('Package v'));
    const sendOnce = async (label: string) => {
      await panel.getByRole('button', { name: /Send to editor/i }).click();
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      await expect.poll(async () => (await packages()).map((p) => p.item), { timeout: 20_000 }).toContain(label);
    };
    await sendOnce('Package v1');
    await expect.poll(async () => ((await admin.from('notifications').select('title').eq('user_id', editor.id)).data ?? []).map((n) => n.title),
      { timeout: 20_000 }).toContainEqual(expect.stringContaining('package v1'));

    // Nobody reached: the log must be rolled back, not left as a sent package with no notification anywhere.
    const sql = async (q: string) => {
      const pg = new Pg({ connectionString: dbUrl });
      await pg.connect();
      try { await pg.query(q); } finally { await pg.end(); }
    };
    await sql('revoke insert on public.notifications from authenticated');
    try {
      await page.reload();
      const panelNow = await open(page);
      await expect(panelNow).toBeVisible({ timeout: 30_000 });
      await panelNow.getByRole('button', { name: /Send to editor/i }).click();
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      await expect(page.getByText(/was not sent and has been removed/)).toBeVisible({ timeout: 20_000 });
      expect(await packages()).not.toContain('Package v2');
    } finally {
      await sql('grant insert on public.notifications to authenticated');
    }
    await sendOnce('Package v2');

    const ctx = await browser.newContext();
    const epage = await ctx.newPage();
    await signInAs(epage, { email: editor.email, password: PASSWORD });
    await epage.goto('/studio?tab=post&view=editorial');
    await chooseProject(epage, projectId, { timeout: 30_000 });
    const row = epage.getByRole('listitem').filter({ hasText: 'Package v2' });
    await expect(row).toBeVisible({ timeout: 30_000 });
    await expect(row).toContainText('still waiting');
    await row.getByRole('button', { name: 'I have this package' }).click();
    await expect.poll(async () => ((await admin.from('change_acknowledgements').select('user_id').eq('project_id', projectId).like('note_id', 'pkg:%').eq('user_id', editor.id)).data ?? []).length,
      { timeout: 20_000 }).toBe(1);
    await expect(row).toContainText(editor.username);
    await expect(row).toContainText('1 still waiting');
    await ctx.close();

    // Plain crew are not shapers: the database gives them only their own receipt, so the card shows their own status and no roster or wait count.
    const cctx = await browser.newContext();
    const cpage = await cctx.newPage();
    await signInAs(cpage, { email: crew.email, password: PASSWORD });
    await cpage.goto('/studio?tab=post&view=editorial');
    await chooseProject(cpage, projectId, { timeout: 30_000 });
    const crewRow = cpage.getByRole('listitem').filter({ hasText: 'Package v2' });
    await expect(crewRow).toBeVisible({ timeout: 30_000 });
    await expect(crewRow).toContainText('You have not marked this package as received yet.');
    await expect(crewRow).not.toContainText('still waiting');
    await expect(crewRow).not.toContainText(editor.username);
    await expect(crewRow).not.toContainText('Nobody');
    await cctx.close();
  });
});
