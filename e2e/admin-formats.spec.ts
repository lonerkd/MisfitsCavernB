import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Browser } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// An admin adds a project format without a deploy, is refused a duplicate in
// words, and removes it (confirmed); a member is turned away and the database
// refuses their write. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const NAME = `Live Show ${TAG}`;

test.describe.serial('Admin formats (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const users: Record<'boss' | 'member', { id: string; email: string }> = {} as never;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const k of ['boss', 'member'] as const) {
      const email = `fm${k}.${TAG}@journey.test`;
      const data = await stack.createUser({ email, password: PASSWORD, username: `${k}${TAG}` });
      users[k] = { id: data.id, email };
    }
    await admin.from('profiles').update({ is_admin: true }).eq('id', users.boss.id);
  });
  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('project_formats').delete().eq('name', NAME);
    for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id);
  });

  const signIn = async (browser: Browser, email: string) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await signInAs(page, { email: email, password: PASSWORD });
    return { ctx, page };
  };

  test('an admin adds a format, is refused a duplicate, and removes it', async ({ browser }) => {
    test.setTimeout(120_000);
    const boss = await signIn(browser, users.boss.email);
    await boss.page.goto('/admin/formats');
    const form = boss.page.getByRole('form', { name: 'Add a format' });
    await expect(form).toBeVisible({ timeout: 30_000 });
    const fill = async () => {
      const n = form.getByLabel('Name', { exact: true });
      await expect(async () => { await n.fill(NAME); await expect(n).toHaveValue(NAME, { timeout: 1000 }); }).toPass({ timeout: 20_000 });
    };
    await fill();
    await form.getByLabel('One line').fill('One night, one room.');
    await form.getByLabel('Script format').selectOption('treatment');
    await form.getByLabel('Crew roles to confirm').fill('Director, Producer, director');
    if (process.env.SHOTS) await form.getByLabel('Crew roles to confirm').screenshot({ path: `${process.env.SHOTS}/format-roles.png` });
    await form.getByRole('group', { name: 'Skips' }).getByRole('switch', { name: 'Skip post-production' }).click();
    await form.getByRole('button', { name: 'Add format' }).click();
    await expect(boss.page.getByText(`Added ${NAME}`)).toBeVisible({ timeout: 20_000 });
    await expect(boss.page.getByRole('list', { name: 'Formats' }).getByText(NAME)).toBeVisible();
    expect((await admin.from('project_formats').select('name, blurb, script_format, skip_phases, required_roles').eq('name', NAME).single()).data).toEqual({ name: NAME, blurb: 'One night, one room.', script_format: 'treatment', skip_phases: ['post-production'], required_roles: ['Director', 'Producer'] });

    // The pack editor: change what its production phase is called and which milestone does not apply.
    await boss.page.getByRole('button', { name: `Edit ${NAME}` }).click();
    const edit = boss.page.getByRole('form', { name: `Edit ${NAME}` });
    await edit.getByLabel('Production is called', { exact: true }).fill('Live night');
    await edit.getByRole('switch', { name: 'Cast a role' }).click();
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(boss.page.getByText(`Saved ${NAME}`)).toBeVisible({ timeout: 20_000 });
    const saved = (await admin.from('project_formats').select('phase_labels, skip_milestones, skip_phases').eq('name', NAME).single()).data;
    expect(saved).toMatchObject({ skip_milestones: ['casting'], skip_phases: ['post-production'] });
    expect((saved?.phase_labels as Record<string, { label: string }>).production.label).toBe('Live night');

    await fill();
    await form.getByRole('button', { name: 'Add format' }).click();
    await expect(boss.page.getByText(`“${NAME}” is already a format.`)).toBeVisible();

    await boss.page.getByRole('button', { name: `Remove ${NAME}` }).click();
    await boss.page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(boss.page.getByText(`Removed ${NAME}`)).toBeVisible({ timeout: 20_000 });
    expect((await admin.from('project_formats').select('name').eq('name', NAME)).data).toEqual([]);
    await boss.ctx.close();
  });

  test('a member is turned away, and the database refuses their write', async ({ browser, stack }) => {
    test.setTimeout(120_000);
    const member = await signIn(browser, users.member.email);
    await member.page.goto('/admin/formats');
    // The proxy sends a non-admin home: wait for that, so the absence below is read on a loaded page.
    await expect.poll(() => new URL(member.page.url()).pathname, { timeout: 30_000 }).toBe('/');
    await expect(member.page.getByRole('form', { name: 'Add a format' })).toHaveCount(0);
    await member.ctx.close();

    const asMember = stack.anonClient();
    await asMember.auth.signInWithPassword({ email: users.member.email, password: PASSWORD });
    const { error } = await asMember.from('project_formats').insert({ name: `Sneaky ${TAG}`, blurb: '', icon: 'film', script_format: 'screenplay', position: 999 });
    expect(error).not.toBeNull();
  });
});
