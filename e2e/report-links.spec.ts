import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Browser } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// An outsider reports a shared script, a review link, a person's page, a shared mood board and a shared project from the
// page itself; the owner sees no flag; an admin closes the script's, the board's and the project's links from the queue. Desktop and phone. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe.serial('Reporting from shared pages (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const u = { sam: { id: '', email: `rl.sam.${TAG}@journey.test`, name: `rlsam${TAG}` }, riley: { id: '', email: `rl.riley.${TAG}@journey.test`, name: `rlriley${TAG}` }, boss: { id: '', email: `rl.boss.${TAG}@journey.test`, name: `rlboss${TAG}` } };
  let projectId = '';
  let scriptPath = '';
  let reviewPath = '';
  let boardPath = '';
  let sharedPath = '';

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const p of Object.values(u)) p.id = (await stack.createUser({ email: p.email, password: PASSWORD, username: p.name })).id;
    await admin.from('profiles').update({ is_admin: true }).eq('id', u.boss.id);
    await admin.from('profiles').update({ portfolio_page: 'public' }).eq('id', u.sam.id);
    const sam = stack.anonClient();
    await sam.auth.signInWithPassword({ email: u.sam.email, password: PASSWORD });
    projectId = (await sam.from('projects').insert({ title: `Links ${TAG}`, creator_id: u.sam.id }).select('id').single()).data!.id;
    const script = (await sam.from('scripts').insert({ title: `Heist ${TAG}`, content: 'INT. VAULT - NIGHT', created_by: u.sam.id, last_edited_by: u.sam.id, project_id: projectId }).select('id').single()).data!;
    scriptPath = `/s/${(await sam.from('scripts').update({ shared: true }).eq('id', script.id).select('share_token').single()).data!.share_token}`;
    const version = (await sam.from('item_versions').insert({ project_id: projectId, script_id: script.id, label: 'Round' }).select('id').single()).data!;
    await sam.from('item_versions').update({ status: 'sent' }).eq('id', version.id);
    reviewPath = `/review/${(await sam.from('review_links').insert({ project_id: projectId, version_ids: [version.id] }).select('token').single()).data!.token}`;
    const board = (await sam.from('mood_boards').insert({ project_id: projectId, name: `Board ${TAG}` }).select('id').single()).data!;
    boardPath = `/b/${(await sam.from('mood_board_shares').insert({ board_id: board.id, project_id: projectId }).select('token').single()).data!.token}`;
    sharedPath = `/shared/${(await sam.from('projects').update({ visibility: 'link' }).eq('id', projectId).select('share_token').single()).data!.share_token}`;
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('reports').delete().eq('reporter_id', u.riley.id);
    await admin.from('projects').delete().eq('id', projectId);
    for (const p of Object.values(u)) await admin.auth.admin.deleteUser(p.id);
  });

  const open = async (browser: Browser, who: keyof typeof u, width = 1280, height = 900) => {
    const ctx = await browser.newContext({ viewport: { width, height } });
    const page = await ctx.newPage();
    await signInAs(page, { email: u[who].email, password: PASSWORD });
    return { ctx, page };
  };

  test('the outsider reports each page; the owner sees no flag', async ({ browser }) => {
    test.setTimeout(180_000);
    const riley = await open(browser, 'riley', 390, 844);
    const sam = await open(browser, 'sam');
    for (const [path, noun, kind] of [[scriptPath, 'shared script', 'script'], [reviewPath, 'review link', 'review'], [`/u/${u.sam.name}`, 'profile', 'profile'], [boardPath, 'shared mood board', 'board'], [sharedPath, 'shared project', 'project']] as const) {
      await riley.page.goto(path);
      const flag = riley.page.getByRole('button', { name: `Report this ${noun}` });
      await expect(flag).toBeVisible({ timeout: 30_000 });
      if (process.env.SHOTS) await riley.page.screenshot({ path: `${process.env.SHOTS}/report-${kind}-phone.png`, fullPage: true });
      await flag.click();
      await riley.page.getByRole('textbox').last().fill('This is not theirs');
      await riley.page.getByRole('button', { name: 'Send report' }).click();
      await expect(riley.page.getByText('Thanks — the admins will look at it.')).toBeVisible({ timeout: 20_000 });
      await sam.page.goto(path);
      await sam.page.waitForLoadState('networkidle');
      await expect(sam.page.getByRole('button', { name: `Report this ${noun}` })).toHaveCount(0);
    }
    expect((await admin.from('reports').select('kind').eq('reporter_id', u.riley.id)).data?.map((r) => r.kind).sort()).toEqual(['board', 'profile', 'project', 'review', 'script']);
    await riley.ctx.close();
    await sam.ctx.close();
  });

  test('an admin closes the script link from the queue', async ({ browser }) => {
    test.setTimeout(120_000);
    const boss = await open(browser, 'boss');
    await boss.page.goto('/admin/reports');
    const card = boss.page.getByRole('listitem').filter({ hasText: `Heist ${TAG}` }).filter({ hasText: 'Shared script' });
    await expect(card).toBeVisible({ timeout: 30_000 });
    if (process.env.SHOTS) await boss.page.screenshot({ path: `${process.env.SHOTS}/report-queue-desktop.png` });
    await card.getByRole('textbox').fill('Stolen work');
    await card.getByRole('button', { name: 'Close the link' }).click();
    await boss.page.getByRole('button', { name: 'Close the link' }).last().click();
    await expect(boss.page.getByText('Link closed, and the report is resolved')).toBeVisible({ timeout: 20_000 });
    expect((await admin.from('scripts').select('shared').eq('project_id', projectId).single()).data?.shared).toBe(false);
    await boss.ctx.close();
  });

  test('an admin closes the board and project links from the queue', async ({ browser }) => {
    test.setTimeout(120_000);
    const boss = await open(browser, 'boss');
    await boss.page.goto('/admin/reports');
    for (const [title, label] of [[`Board ${TAG}`, 'Shared mood board'], [`Links ${TAG}`, 'Shared project']] as const) {
      const card = boss.page.getByRole('listitem').filter({ hasText: title }).filter({ hasText: label });
      await expect(card).toBeVisible({ timeout: 30_000 });
      await card.getByRole('textbox').fill('Not theirs to share');
      await card.getByRole('button', { name: 'Close the link' }).click();
      await boss.page.getByRole('button', { name: 'Close the link' }).last().click();
      await expect(card).toHaveCount(0, { timeout: 20_000 });
    }
    expect((await admin.from('mood_board_shares').select('board_id').eq('project_id', projectId)).data).toHaveLength(0);
    expect((await admin.from('projects').select('visibility').eq('id', projectId).single()).data?.visibility).toBe('team');
    // The links themselves no longer open either page's content.
    const riley = await open(browser, 'riley', 390, 844);
    for (const [path, name] of [[boardPath, `Board ${TAG}`], [sharedPath, `Links ${TAG}`]] as const) {
      await riley.page.goto(path);
      await riley.page.waitForLoadState('networkidle');
      await expect(riley.page.getByText(name)).toHaveCount(0);
    }
    await riley.ctx.close();
    await boss.ctx.close();
  });
});
