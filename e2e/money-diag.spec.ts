import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Money in a real browser against a local stack: a purchase order against a
// budget line with a new vendor, paid (the line's actual follows), and a crew
// member's hours approved at a rate. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function axeViolations(page: Page): Promise<string[]> {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
    .map((a) => a.finished.catch(() => undefined))));
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 140)} ${n.any?.[0]?.message ?? ''}`).join(' | ')}`);
  });
}

test.describe('Money (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  const owner = { id: '', email: `money-owner.${TAG}@journey.test` };
  const crew = { id: '', email: `money-crew.${TAG}@journey.test` };
  let projectId: string;
  let lineId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    for (const [who, name] of [[owner, `mowner${TAG}`], [crew, `mcrew${TAG}`]] as const) {
      who.id = (await stack.createUser({ email: who.email, password: PASSWORD, username: name })).id;
    }
    projectId = (await admin.from('projects').insert({ title: `Ledger ${TAG}`, creator_id: owner.id, status: 'pre-production' }).select('id').single()).data!.id;
    await admin.from('project_crew').insert({ project_id: projectId, user_id: crew.id, craft: 'Gaffer', status: 'confirmed' });
    lineId = (await admin.from('budget_items').insert({ project_id: projectId, category: 'Camera', amount: 1000, created_by: owner.id }).select('id').single()).data!.id;
    await admin.from('timesheets').insert({ project_id: projectId, user_id: crew.id, work_date: '2026-11-03', hours: 10 });
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('projects').delete().eq('id', projectId);
  });

  for (let n = 1; n <= 15; n++) test(`diag ${n}: add spend`, async ({ page }) => {
    page.on('console', (m) => { if (m.text().startsWith('[form]')) console.log(`${n} ${m.text()}`); });
    await page.addInitScript(() => {
      let last: Element | null = null;
      new MutationObserver(() => {
        const f = document.querySelector('form[aria-label="Add spend"]');
        if (f !== last) { console.log('[form] ' + (f ? (last ? 'replaced' : 'mounted') : 'removed') + ' ' + Math.round(performance.now()) + ' ' + location.search); last = f; }
      }).observe(document, { childList: true, subtree: true });
    });
    const values = async (tag: string) => console.log(`${n} [values ${tag}] ` + JSON.stringify(await page.locator('form[aria-label="Add spend"]').evaluate((f) => [...f.querySelectorAll('input,select')].map((e) => (e as HTMLInputElement).value))));
    test.setTimeout(120_000);
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await signInAs(page, { email: owner.email, password: PASSWORD });

    await page.goto('/studio?tab=production&view=money');
    await chooseProject(page, projectId);

    const spend = page.getByRole('region', { name: /Spend/ });
    await expect(page.getByRole('cell', { name: 'Camera' })).toBeVisible({ timeout: 20_000 });
    await spend.getByLabel('What for').fill('Lens package');
    await values('1');
    await spend.getByLabel('Amount ($)').fill('400');
    await values('2');
    await spend.getByLabel('Budget line').selectOption({ label: 'Camera' });
    await values('3');
    await spend.getByLabel('Vendor').selectOption('__new');
    await values('4');
    await spend.getByLabel('New vendor name').fill('Lens House');
    await values('5');
    await spend.getByLabel('PO number').fill('PO-001');
    await values('6');
    await spend.getByRole('button', { name: 'Add spend' }).click({ timeout: 10_000 });
    await expect(spend.getByText('Lens package').first()).toBeVisible();
  });
});
