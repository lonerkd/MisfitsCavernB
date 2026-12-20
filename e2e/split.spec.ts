import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';
import type { Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';

// Split screen in a real browser against a local stack: the script beside
// the Studio, linked — the caret's scene lights up in the Studio, the Studio
// sends the script to a scene — any surface in either pane, keyboard resize,
// and only this site may frame its pages. Opt-in: E2E_LOCAL_STACK=1.
const PASSWORD = randomUUID();
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SCRIPT = 'INT. CAVE - NIGHT\n\nSam lights the lantern.\n\nSAM\nWho’s there?\n\nEXT. RIDGE - DAWN\n\nWind over the ridge.\n';

async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ content: AXE });
  return page.evaluate(async () => {
    const r = await (window as any).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v: any) => `${v.id}: ${v.nodes.slice(0, 3).map((n: any) => `${n.target.join(' ')} ${n.html.slice(0, 140)} ${n.any?.[0]?.message ?? ''}`).join(' | ')}`);
  });
}

test.describe('Split screen (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  let admin: SupabaseClient;
  let userId: string;
  let email: string;
  let projectId: string;
  let otherId: string;
  let scriptId: string;

  test.beforeAll(async ({ stack }) => {
    admin = stack.admin;
    email = `sp.${Date.now()}@journey.test`;
    const data = await stack.createUser({ email, password: PASSWORD, username: `sp${Date.now().toString(36)}` });
    userId = data.id;
    projectId = (await admin.from('projects').insert({ title: 'Two Panes', creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    otherId = (await admin.from('projects').insert({ title: 'Other Side', creator_id: userId, status: 'pre-production' }).select('id').single()).data!.id;
    scriptId = (await admin.from('scripts').insert({ title: 'Two Panes', content: SCRIPT, project_id: projectId, created_by: userId, last_edited_by: userId }).select('id').single()).data!.id;
  });

  test.afterAll(async () => {
    if (!admin) return;
    await admin.from('scripts').delete().eq('project_id', projectId);
  });

  test('only this site may frame its pages; public share pages stay embeddable', async ({ request }) => {
    const app = await request.get('/auth');
    expect(app.headers()['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(app.headers()['x-frame-options']).toBe('SAMEORIGIN');
    const share = await request.get('/p/not-a-token');
    expect(share.headers()['content-security-policy'] ?? '').not.toContain('frame-ancestors');
  });

  test('script beside the Studio, linked both ways; any surface; keyboard resize', async ({ page }) => {
    await signInAs(page, { email: email, password: PASSWORD });

    await page.goto('/studio?tab=scenes');
    await chooseProject(page, projectId);
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('project_id', projectId).is('removed_at', null)).data?.length, { timeout: 20_000 }).toBe(2);
    const scenes = (await admin.from('scenes').select('id, scene_number').eq('project_id', projectId).order('scene_number')).data!;

    // Ctrl+\ from the script opens it beside its companion, the Studio's scenes.
    await page.goto(`/editor?view=write&script=${scriptId}`);
    // The editor's view transition briefly shows two; wait for it to settle.
    await expect(page.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });
    await page.keyboard.press('Control+Backslash');
    await page.waitForURL(/\/split\?/);
    const first = page.frameLocator('iframe[title^="First pane"]');
    const second = page.frameLocator('iframe[title^="Second pane"]');
    await expect(first.getByRole('textbox', { name: 'Script', exact: true })).toHaveCount(1, { timeout: 20_000 });
    await expect(second.getByRole('article', { name: /^Scene 2:/ })).toBeVisible({ timeout: 20_000 });
    // Panes carry no suite chrome of their own; the split page carries the
    // slim island (Map, project, Linked disc) instead of the full dock.
    await expect(first.getByRole('navigation', { name: 'Suite' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Suite' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Split island' })).toBeVisible();

    // Caret into scene 2 → the Studio shows scene 2.
    await first.getByRole('textbox', { name: 'Script', exact: true }).evaluate((el) => {
      const ta = el as HTMLTextAreaElement;
      const at = ta.value.indexOf('Wind over');
      ta.focus();
      ta.setSelectionRange(at, at);
      ta.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await expect(second.getByRole('article', { name: /^Scene 2:/ })).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });

    // The Studio sends the script to scene 1.
    await second.getByRole('button', { name: 'In script — open scene 1' }).click();
    await expect.poll(() => first.getByRole('textbox', { name: 'Script', exact: true }).evaluate((el) => (el as HTMLTextAreaElement).selectionStart), { timeout: 10_000 }).toBe(0);
    // …and the script's new scene comes back to the Studio.
    await expect(second.getByRole('article', { name: /^Scene 1:/ })).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });

    // Unlinked panes don't follow.
    await page.getByRole('switch', { name: 'Linked' }).click();
    await first.getByRole('textbox', { name: 'Script', exact: true }).evaluate((el) => {
      const ta = el as HTMLTextAreaElement;
      const at = ta.value.indexOf('Wind over');
      ta.focus();
      ta.setSelectionRange(at, at);
      ta.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await page.waitForTimeout(800);
    await expect(second.getByRole('article', { name: /^Scene 1:/ })).toHaveAttribute('aria-current', 'location');
    await page.getByRole('switch', { name: 'Linked' }).click();

    // Any surface in either pane; the URL remembers where the panes are.
    await page.getByRole('region', { name: /^Second pane/ }).getByRole('button', { name: 'Scenes' }).click();
    await page.getByRole('dialog', { name: 'Show in this pane' }).getByRole('button', { name: 'Readiness' }).click();
    await expect(second.getByRole('region', { name: 'Ready to shoot' })).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => new URL(page.url()).searchParams.get('b')).toContain('view=readiness');
    // Linked: the caret's scene opens in Readiness too.
    await first.getByRole('textbox', { name: 'Script', exact: true }).evaluate((el) => {
      const ta = el as HTMLTextAreaElement;
      ta.focus();
      ta.setSelectionRange(5, 5);
      ta.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await expect(second.locator(`#rd-row-${scenes[0].id} button[aria-expanded="true"]`)).toBeVisible({ timeout: 10_000 });

    // Keyboard resize; swap.
    const divider = page.getByRole('separator', { name: 'Resize the panes' });
    await divider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(divider).toHaveAttribute('aria-valuenow', '55');
    await page.getByRole('button', { name: 'Swap the panes' }).click();
    await expect(page.frameLocator('iframe[title^="First pane"]').getByRole('region', { name: 'Ready to shoot' })).toBeVisible({ timeout: 20_000 });

    expect(await axeViolations(page)).toEqual([]);
  });

  test('two-way attention: Breakdown and Schedule follow the caret; selecting there moves it without stealing focus', async ({ page }) => {
    await signInAs(page, { email: email, password: PASSWORD });

    await page.goto('/studio?tab=scenes');
    await chooseProject(page, projectId);
    await expect.poll(async () => (await admin.from('scenes').select('id').eq('project_id', projectId).is('removed_at', null)).data?.length, { timeout: 20_000 }).toBe(2);
    const scenes = (await admin.from('scenes').select('id, scene_number').eq('project_id', projectId).order('scene_number')).data!;

    const a = encodeURIComponent(`/editor?view=write&script=${scriptId}`);
    const b = encodeURIComponent('/studio?tab=production&view=breakdown');
    await page.goto(`/split?a=${a}&b=${b}&link=1`);
    const first = page.frameLocator('iframe[title^="First pane"]');
    const second = page.frameLocator('iframe[title^="Second pane"]');
    const scriptBox = first.getByRole('textbox', { name: 'Script', exact: true });
    await expect(scriptBox).toHaveCount(1, { timeout: 20_000 });
    await expect(second.getByRole('group', { name: 'Group by' })).toBeVisible({ timeout: 20_000 });

    const caretTo = async (needle: string) => {
      await scriptBox.evaluate((el, text) => {
        const ta = el as HTMLTextAreaElement;
        const at = ta.value.indexOf(text);
        ta.focus();
        ta.setSelectionRange(at, at);
        ta.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      }, needle);
    };
    const caretAt = () => scriptBox.evaluate((el) => (el as HTMLTextAreaElement).selectionStart);

    // Caret into scene 2 → the Breakdown switches to its sheets and rings scene 2.
    await caretTo('Wind over');
    await expect(second.locator(`#bd-scene-${scenes[1].id}`)).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });
    await expect(second.getByRole('group', { name: 'Group by' }).getByRole('button', { name: 'By scene' })).toHaveAttribute('aria-pressed', 'true');

    // Selecting scene 1's sheet head moves the script's caret there, and
    // focus stays in the Studio pane (the editor never takes the keyboard).
    await second.locator(`#bd-scene-${scenes[0].id}`).getByText('INT. CAVE - NIGHT').click();
    await expect.poll(caretAt, { timeout: 10_000 }).toBe(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('title') ?? '')).toContain('Second pane');
    expect(await scriptBox.evaluate((el) => document.activeElement === el)).toBe(false);

    // The Schedule's strips follow the caret too.
    await page.getByRole('region', { name: /^Second pane/ }).getByRole('button', { name: 'Breakdown' }).click();
    await page.getByRole('dialog', { name: 'Show in this pane' }).getByRole('button', { name: 'Schedule' }).click();
    const strip2 = second.getByRole('listitem', { name: /^Scene 2,/ });
    await expect(strip2).toBeVisible({ timeout: 20_000 });
    await caretTo('Wind over');
    await expect(strip2).toHaveAttribute('aria-current', 'location', { timeout: 10_000 });

    // Selecting a strip moves the caret, focus still in the Studio pane.
    await second.getByRole('listitem', { name: /^Scene 1,/ }).getByText('INT. CAVE - NIGHT').click();
    await expect.poll(caretAt, { timeout: 10_000 }).toBe(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('title') ?? '')).toContain('Second pane');
    expect(await scriptBox.evaluate((el) => document.activeElement === el)).toBe(false);

    // Unlinked, a Studio selection does not move the script.
    await page.getByRole('switch', { name: 'Linked' }).click();
    await strip2.getByText('EXT. RIDGE - DAWN').click();
    await page.waitForTimeout(900);
    expect(await caretAt()).toBe(0);
  });

  test('the project in two panes: the button, a tile opening beside it, and the picker naming this project', async ({ page }) => {
    await signInAs(page, { email: email, password: PASSWORD });
    // A wide window, so the one-time offer is made too; declining it must not come back.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/projects/${projectId}`);
    const offer = page.getByRole('region', { name: 'Work in two panes' });
    await expect(offer).toBeVisible({ timeout: 20_000 });
    await offer.getByRole('button', { name: 'Not now' }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Two Panes' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('region', { name: 'Work in two panes' })).toHaveCount(0);

    // The button opens the project beside the tool its phase works in.
    await page.getByRole('link', { name: 'Two panes' }).click();
    await page.waitForURL(/\/split\?/);
    const first = page.frameLocator('iframe[title^="First pane"]');
    await expect(first.getByRole('heading', { name: 'Two Panes' })).toBeVisible({ timeout: 20_000 });
    expect(new URL(page.url()).searchParams.get('a')).toBe(`/projects/${projectId}`);

    // A tile in the project pane comes up in the other pane, and the project stays where it is.
    await first.getByRole('link', { name: /^Script editor/ }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('b'), { timeout: 20_000 }).toContain('/editor');
    expect(new URL(page.url()).searchParams.get('a')).toBe(`/projects/${projectId}`);

    // The picker offers this project's own page, and every Studio tab.
    await page.getByRole('region', { name: /^Second pane/ }).getByRole('button', { name: /Script|Editor/ }).click();
    const picker = page.getByRole('dialog', { name: 'Show in this pane' });
    await expect(picker.getByRole('button', { name: 'This project' })).toBeVisible();
    for (const tab of ['Overview', 'Story', 'Library', 'Production', 'Post', 'Share']) {
      await expect(picker.getByRole('button', { name: tab, exact: true })).toBeVisible();
    }
  });

  test('switching project does not leave the editor pane on the old project\'s script (3.83)', async ({ page }) => {
    await signInAs(page, { email: email, password: PASSWORD });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio?tab=scenes');
    await chooseProject(page, projectId);
    const a = encodeURIComponent(`/editor?view=write&script=${scriptId}`);
    await page.goto(`/split?a=${a}&b=${encodeURIComponent('/lounge')}`);
    const island = page.getByRole('navigation', { name: 'Split island' });
    await expect(island.getByRole('button', { name: /Switch project/ })).toBeVisible({ timeout: 20_000 });
    expect(new URL(page.url()).searchParams.get('a')).toContain(`script=${scriptId}`);
    await island.getByRole('button', { name: /Switch project/ }).click();
    await page.getByRole('listbox', { name: 'Projects' }).getByRole('option', { name: /Other Side/ }).click();
    // The pane that held Two Panes' script is re-pointed at the plain editor, which opens the active project's own.
    await expect.poll(() => new URL(page.url()).searchParams.get('a') ?? '', { timeout: 20_000 }).not.toContain('script=');
    expect(new URL(page.url()).searchParams.get('a')).toContain('/editor');
  });

  test('the split island: Map acts on the focused pane, Shift+Enter on the other, Caps+0 relays from a pane', async ({ page }) => {
    await signInAs(page, { email: email, password: PASSWORD });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/split?a=${encodeURIComponent(`/projects/${projectId}`)}&b=${encodeURIComponent('/lounge')}`);
    const first = page.frameLocator('iframe[title^="First pane"]');
    await expect(first.getByRole('heading', { name: 'Two Panes' })).toBeVisible({ timeout: 20_000 });

    // The island: Map, the project verb, Linked as a disc switch.
    const island = page.getByRole('navigation', { name: 'Split island' });
    await expect(island.getByRole('switch', { name: 'Linked' })).toBeVisible();
    await expect(island.getByRole('button', { name: /Switch project/ })).toBeVisible();

    // One project verb (3.67 slice 5): the pane bar names the project, not the
    // address; switching project re-points the pane that names it, keeping its
    // place, and switching back returns it.
    const firstPane = page.getByRole('region', { name: /^First pane/ });
    await expect(firstPane.locator('[data-pane-project]')).toHaveText('in Two Panes');
    await island.getByRole('button', { name: /Switch project/ }).click();
    await page.getByRole('listbox', { name: 'Projects' }).getByRole('option', { name: /Other Side/ }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('a'), { timeout: 20_000 }).toBe(`/projects/${otherId}`);
    await expect(first.getByRole('heading', { name: 'Other Side' })).toBeVisible({ timeout: 20_000 });
    await expect(firstPane.locator('[data-pane-project]')).toHaveText('in Other Side');
    await island.getByRole('button', { name: /Switch project/ }).click();
    await page.getByRole('listbox', { name: 'Projects' }).getByRole('option', { name: /Two Panes/ }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('a'), { timeout: 20_000 }).toBe(`/projects/${projectId}`);
    await expect(first.getByRole('heading', { name: 'Two Panes' })).toBeVisible({ timeout: 20_000 });

    // Focus the first pane, open the Map from the island, choose Breakdown:
    // the focused pane navigates, the other stays.
    await page.getByRole('region', { name: /^First pane/ }).click({ position: { x: 40, y: 18 } });
    await island.getByRole('button', { name: /Tool map for the focused pane/ }).click();
    const map = page.getByRole('dialog', { name: /Tool map/ });
    await expect(map).toBeVisible();
    await map.getByRole('option', { name: /Breakdown/ }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('a'), { timeout: 20_000 }).toContain('view=breakdown');
    expect(new URL(page.url()).searchParams.get('b')).toContain('/lounge');

    // Shift+click sends the place to the other pane instead.
    await island.getByRole('button', { name: /Tool map for the focused pane/ }).click();
    await page.getByRole('dialog', { name: /Tool map/ }).getByRole('option', { name: /^Schedule/ }).click({ modifiers: ['Shift'] });
    await expect.poll(() => new URL(page.url()).searchParams.get('b'), { timeout: 20_000 }).toContain('view=schedule');
    expect(new URL(page.url()).searchParams.get('a')).toContain('view=breakdown');

    // Caps+0 inside a pane (not typing) relays to the split island's Map (the Map's key since the Caps layer, #1187; W is
    // the Write app now).
    await first.locator('body').evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '0', code: 'Digit0', modifierCapsLock: true, bubbles: true, cancelable: true }));
    });
    await expect(page.getByRole('dialog', { name: /Tool map/ })).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /Tool map/ })).toHaveCount(0);
  });
});
