import { randomUUID } from 'node:crypto';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { SupabaseClient } from '@supabase/supabase-js';
import { STUDIO_SECTION_IDS, sectionTools } from '../lib/os/studio-sections';
import { toolSlug } from '../lib/os/studio-paths';

// Every Studio tool fits a phone: none pushes the page wider than the screen (3.75 item 7). A 2026-12-20 sweep of the 57 tools at
// 390 and 360 px found World's add rows and Find's mode switch 100 px too wide; both were fixed and this keeps all of them honest.
// Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const TAG = Date.now().toString(36);
const SCRIPT = [
  'INT. CABIN - DAY', '', 'Sam waits.', '', 'SAM', 'Hello there, how long has it been.', '',
  'EXT. LAKE - NIGHT', '', 'Sam walks to the water.', '', 'INT. CAR - DAY', '', 'JORDAN', 'We should go.', '',
].join('\n');
const PATHS = STUDIO_SECTION_IDS.filter((s) => s !== 'home').flatMap((s) => sectionTools(s).map((t) => `/studio/${s}/${toolSlug(t.key)}`));

test.describe('Studio tools on a phone (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.use({ viewport: { width: 360, height: 740 } });
  test.setTimeout(300_000);

  let admin: SupabaseClient;
  let userId: string;
  let projectId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    const data = await stack.createUser({ email: `phone.${TAG}@journey.test`, password: PASSWORD, username: `phone${TAG}` });
    userId = data.id;
    projectId = (await admin.from('projects').insert({ title: `Wide ${TAG}`, creator_id: userId, status: 'production' }).select('id').single()).data!.id;
    await admin.from('scripts').insert({ title: 'Cabin', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId });
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
    await admin.from('projects').delete().eq('id', projectId);
  });

  test('no tool pushes the page wider than the screen', async ({ page }) => {
    await signInAs(page, { email: `phone.${TAG}@journey.test`, password: PASSWORD });
    const wide: string[] = [];
    for (const path of PATHS) {
      await page.goto(`${path}?project=${projectId}`, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle').catch(() => {});
      const over = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const clipped = (el: Element) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
        const out = Array.from(document.querySelectorAll('body *')).find((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > w + 2 && getComputedStyle(el).position !== 'fixed' && !clipped(el); });
        if (out) return `${out.tagName.toLowerCase()}.${String(out.className).slice(0, 40)} "${(out.textContent ?? '').slice(0, 24)}" ends at ${Math.round(out.getBoundingClientRect().right)} of ${w}`;
        return document.documentElement.scrollWidth > w + 2 ? `the page scrolls sideways (${document.documentElement.scrollWidth} of ${w})` : null;
      });
      if (over) wide.push(`${path}: ${over}`);
    }
    expect(wide, `these tools run wider than the screen: ${wide.join(', ')}`).toEqual([]);
  });
});
