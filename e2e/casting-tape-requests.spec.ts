import { test, expect, stackEnabled, stackSkipReason } from './support/stack';

// BACKLOG 4.15: a performer sends their own self-tape. The casting team makes a link for a role; the performer opens it, signs in,
// pastes a link to their tape; the team sees it and adds them to the shortlist. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = ['INT. DOCK OFFICE - NIGHT', '', 'MAYA', 'We close at ten.', '', 'LUIS', 'Then we have an hour.', ''].join('\n');

test.describe('Self-tape request links (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('make a link, a performer signs in and sends a tape, the team adds them', async ({ page, browser, stack }) => {
    test.setTimeout(240_000);
    const sam = await stack.createUser({ label: 'tapeowner' });
    const performer = await stack.createUser({ label: 'tapeactor' });
    const project = await stack.createProject(sam, { title: `Tapes ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Pier', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });

    // The team makes a link for MAYA.
    await stack.signIn(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto(`/studio?project=${project.id}&tab=production&view=cast`);
    await page.getByRole('button', { name: /^MAYA/ }).click({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Ask for self-tapes' }).click();
    const linkBox = page.getByLabel('Self-tape link for MAYA');
    await expect(linkBox).toBeVisible();
    const link = await linkBox.inputValue();
    expect(link).toMatch(/\/cast\/[0-9a-f]{64}$/);

    // A performer who is signed out is sent to sign in and comes back to the link; they paste a tape.
    const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
    const actor = await ctx.newPage();
    await actor.goto(new URL(link).pathname);
    await actor.waitForURL(/\/auth/, { timeout: 30_000 });
    await actor.fill('input[name="email"]', performer.email);
    await actor.fill('input[name="password"]', performer.password);
    await actor.locator('button[type="submit"]').click();
    await actor.waitForURL(/\/cast\//, { timeout: 30_000 });
    await expect(actor.getByRole('heading', { name: 'MAYA' })).toBeVisible({ timeout: 30_000 });
    await expect(actor.getByText(`Casting for Tapes ${stack.tag}`)).toBeVisible();
    await actor.getByLabel('Link to your tape').fill('https://vimeo.com/987654');
    await actor.getByLabel('A note for the team (optional)').fill('Second take');
    await actor.getByRole('button', { name: 'Send my tape' }).click();
    await expect(actor.getByText('Sent. The casting team has not looked at it yet')).toBeVisible();
    await expect.poll(async () => (await stack.admin.from('casting_tape_submissions').select('url').eq('project_id', project.id)).data?.[0]?.url).toBe('https://vimeo.com/987654');

    // A bad link is refused in words, nothing is stored twice.
    await actor.reload();
    await expect(actor.getByLabel('Link to your tape')).toHaveValue('https://vimeo.com/987654');
    await actor.getByLabel('Link to your tape').fill('ftp://example.com/tape');
    await actor.getByRole('button', { name: 'Replace my tape' }).click();
    await expect(actor.getByText(/web link/)).toBeVisible();
    await expect.poll(async () => (await stack.admin.from('casting_tape_submissions').select('id').eq('project_id', project.id)).data?.length).toBe(1);

    // The team sees the tape and adds the performer to the shortlist.
    await page.reload();
    await page.getByRole('button', { name: /^MAYA/ }).click({ timeout: 60_000 });
    const sub = page.getByTestId('tape-submission');
    await expect(sub).toHaveCount(1);
    await expect(sub).toContainText('Second take');
    await expect(sub.getByRole('link', { name: /Watch tape/ })).toHaveAttribute('href', 'https://vimeo.com/987654');
    await sub.getByRole('button', { name: /^Add .* to the shortlist$/ }).click();
    await expect(page.getByTestId('candidate')).toHaveCount(1);
    await expect(sub).toContainText('On the shortlist');
    await expect.poll(async () => (await stack.admin.from('casting_candidates').select('reel_url, user_id').eq('project_id', project.id)).data?.[0]).toEqual({ reel_url: 'https://vimeo.com/987654', user_id: performer.id });

    // Closing the link tells the next person it is not open any more.
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'CONFIRM' }).click();
    await expect(page.getByLabel('Self-tape link for MAYA')).toHaveCount(0);
    await actor.goto(new URL(link).pathname);
    await expect(actor.getByRole('heading', { name: 'This link is not open' })).toBeVisible({ timeout: 30_000 });
    await ctx.close();
  });
});
