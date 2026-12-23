import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Browser } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// The hiring loop in real browsers against a local stack: a casting call
// written from the Casting board, an actor applies from the card with a
// note, the owner accepts — cast, on the crew, posting closed — and the actor
// sees it in My jobs. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);

test.describe('Hiring loop (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `hire-owner.${TAG}@journey.test`, name: `hireowner${TAG}` };
  const actor = { id: '', email: `hire-actor.${TAG}@journey.test`, name: `hireactor${TAG}` };
  let projectId: string;

  const signIn = async (browser: Browser, who: typeof owner) => {
    const page = await (await browser.newContext()).newPage();
    await signInAs(page, { email: who.email, password: PASSWORD });
    return page;
  };

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const who of [owner, actor]) {
      const data = await stack.createUser({ email: who.email, password: PASSWORD, username: who.name });
      who.id = data.id;
    }
    projectId = (await admin.from('projects').insert({ title: `Tidewater ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('jobs').delete().eq('created_by', owner.id);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('casting call → apply from the card → accept → cast and on the crew', async ({ browser }) => {
    test.setTimeout(150_000);
    const sam = await signIn(browser, owner);
    // Make the project active, then open a casting call as the Casting board links it.
    await sam.goto('/studio');
    await chooseProject(sam, projectId);
    await sam.goto(`/jobs?${new URLSearchParams({ title: 'Casting: Maya', role: 'Actor', character: 'Maya', description: 'Casting Maya.' })}`);
    await expect(sam.getByText(/casting call for/)).toBeVisible({ timeout: 20_000 });
    await sam.getByRole('button', { name: 'Post Position' }).click();
    await expect.poll(async () => (await admin.from('jobs').select('character_name, project_id').eq('created_by', owner.id)).data)
      .toEqual([{ character_name: 'Maya', project_id: projectId }]);
    const jobId = (await admin.from('jobs').select('id').eq('created_by', owner.id).single()).data!.id;

    // The actor applies from the card, with a note.
    const ana = await signIn(browser, actor);
    await ana.goto('/jobs');
    const card = ana.getByTestId('job-card').filter({ hasText: 'Casting call · the role of Maya' });
    await card.getByRole('button', { name: /Apply/ }).click();
    // The form can be re-rendered by the page's first data load right after it opens, which drops what was typed: type again until
    // the note is held (CI once sent the application with no note, the field having been cleared between fill and send).
    const noteField = card.getByLabel(/A note to/);
    await expect(async () => {
      await noteField.fill('Stage and screen, reel on my profile.');
      await expect(noteField).toHaveValue('Stage and screen, reel on my profile.', { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await card.getByRole('button', { name: 'Send application' }).click();
    await expect(card.getByRole('status')).toHaveText(/Applied · pending/i);
    expect((await admin.from('job_applications').select('cover_note').eq('job_id', jobId).single()).data?.cover_note).toBe('Stage and screen, reel on my profile.');

    // The owner's own postings count the application.
    await sam.goto('/jobs');
    await sam.getByRole('button', { name: /^My Jobs/ }).click();
    await expect(sam.getByText('Casting: Maya')).toBeVisible();
    await expect(sam.getByText('1 applicant', { exact: true })).toBeVisible();

    // The owner accepts; the posting closes.
    await sam.goto(`/jobs/${jobId}`);
    await expect(sam.getByText(/Accepting adds them to Tidewater .* crew as Actor and casts them as Maya/)).toBeVisible({ timeout: 20_000 });
    await sam.getByRole('button', { name: /^accept$/i }).click();
    await expect.poll(async () => (await admin.from('character_castings').select('crew_user_id').eq('project_id', projectId).eq('character_name', 'MAYA').maybeSingle()).data?.crew_user_id).toBe(actor.id);
    expect((await admin.from('project_crew').select('craft, status').eq('project_id', projectId).eq('user_id', actor.id).single()).data).toEqual({ craft: 'Actor', status: 'confirmed' });
    expect((await admin.from('jobs').select('status').eq('id', jobId).single()).data?.status).toBe('closed');

    // The actor sees it.
    await ana.goto('/jobs');
    await ana.getByRole('button', { name: /^My Jobs/ }).click();
    await expect(ana.getByText('Casting: Maya')).toBeVisible();
    await expect(ana.getByText('Accepted', { exact: true })).toBeVisible();
  });
});
