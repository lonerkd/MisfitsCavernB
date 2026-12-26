import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { test, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import type { Page } from '@playwright/test';

// Keyboard-only audit: tabs through every page and reports what a person without a
// mouse cannot do. It writes e2e/keyboard-audit.json and prints a summary; it does
// not fail the run (a report, until the findings are fixed and it can gate).
// Opt-in: E2E_LOCAL_STACK=1.
const MAX_TABS = 160;

interface Finding { route: string; kind: string; detail: string }

async function audit(page: Page, route: string): Promise<Finding[]> {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  const out: Finding[] = [];
  const add = (kind: string, detail: string) => out.push({ route, kind, detail });

  // Things that act on a click but a keyboard cannot reach: a pointer cursor on an element
  // that is not focusable, has no interactive role, and sits inside no focusable ancestor.
  const mouseOnly: string[] = await page.evaluate(() => {
    const focusable = 'a[href],button,input,select,textarea,summary,[tabindex],[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=switch],[role=radio],[role=option]';
    const seen: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) continue;
      const cs = getComputedStyle(el);
      if (cs.cursor !== 'pointer' || cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (el.closest(focusable) || el.querySelector(focusable)) continue;
      if (el.closest('label')) continue;
      seen.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`);
      if (seen.length >= 8) break;
    }
    return seen;
  });
  for (const m of mouseOnly) add('mouse-only', m);

  // A frame is another document: a third-party embed (Spotify, YouTube) keeps Tab inside it, and a Split pane is a page audited on its own route. Take them out so the page around them is what gets walked.
  await page.evaluate(() => document.querySelectorAll('iframe').forEach((fr) => fr.remove()));

  // Tab through; note each stop's focus indicator, and whether focus gets stuck.
  await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur?.(); window.scrollTo(0, 0); });
  const stops = new Map<string, number>();
  let noRing = 0;
  const noRingList: string[] = [];
  let last = '';
  let stuck = 0;
  let same = 0;
  for (let i = 0; i < MAX_TABS; i++) {
    await page.evaluate(() => document.querySelectorAll('iframe').forEach((fr) => fr.remove())); // one that loaded late
    await page.keyboard.press('Tab');
    await page.waitForTimeout(120); // a ring that eases in, or the input mode that flips on the keypress, is not a missing ring
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const drawn = (c: CSSStyleDeclaration) => (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none';
      // A field whose wrapper draws the ring (:focus-within) shows it too (the tool search box).
      const wrapper = el.parentElement?.matches(':focus-within') ? getComputedStyle(el.parentElement) : null;
      const ring = drawn(cs) || (!!wrapper && drawn(wrapper));
      const label = (el.getAttribute('aria-label') || el.textContent || (el as HTMLInputElement).placeholder || el.getAttribute('name') || '').trim().slice(0, 40);
      const w = window as unknown as { __kb?: number };
      if (!el.dataset.kb) el.dataset.kb = String((w.__kb = (w.__kb ?? 0) + 1));
      const path = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}|${label}|${el.dataset.kb}`;
      const r = el.getBoundingClientRect();
      return { path, ring, visible: r.width > 0 && r.height > 0, offscreen: r.bottom < 0 || r.top > innerHeight + 4000 };
    });
    if (!info) { if (++stuck > 3) break; continue; }
    stuck = 0;
    // A date or time field spends several Tab presses on its own parts; only a longer stay is a trap.
    if (info.path === last) {
      // A field that keeps Tab for itself (the script) may offer Escape as the way out.
      if (++same === 3) await page.keyboard.press('Escape');
      if (same >= 8) { add('trap', `focus stays on ${info.path}`); break; }
      continue;
    }
    same = 0;
    last = info.path;
    stops.set(info.path, (stops.get(info.path) ?? 0) + 1);
    if (!info.ring && noRing++ < 6) noRingList.push(info.path);
    if (!info.visible) add('hidden-stop', `focus lands on an element with no size: ${info.path}`);
    if ((stops.get(info.path) ?? 0) > 2) break; // the order has looped round
  }
  for (const p of noRingList) add('no-focus-ring', p.replace(/|d+$/, ''));

  // Everything focusable that the tabbing never reached (limited to the first loop).
  const reached = new Set(stops.keys());
  if (process.env.AUDIT_DEBUG) console.log(route, [...stops.keys()].join(" > "));
  const total = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled])'))
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && el.tabIndex >= 0; }).length);
  if (reached.size < Math.min(total, MAX_TABS) * 0.6) add('unreached', `${total} focusable controls on the page, tabbing reached ${reached.size}`);
  return out;
}

test.describe('Keyboard-only audit (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);
  test.setTimeout(1_800_000);

  test('report', async ({ browser, stack }) => {
    const admin = stack.admin;
    const password = randomUUID();
    const email = `kbd.${Date.now()}@journey.test`;
    const u = await stack.createUser({ email, password, username: `kbd${Date.now().toString(36)}` });
    const uid = u.id;
    await admin.from('profiles').update({ is_admin: true, bio: 'Director' }).eq('id', uid);
    const { data: p } = await admin.from('projects').insert({ title: 'Night Shift', creator_id: uid, visibility: 'link' }).select('id, share_token').single();
    await admin.from('scripts').insert({ title: 'Night Shift', content: 'INT. CORRIDOR - NIGHT\n\nMaya pushes a cart.\n\nMAYA\nRoom 12.\n', project_id: p!.id, created_by: uid, last_edited_by: uid });
    const { data: job } = await admin.from('jobs').insert({ title: 'Gaffer', role: 'Gaffer', created_by: uid, project_id: p!.id, status: 'open', description: 'Two nights' }).select('id').single();

    const findings: Finding[] = [];
    const anon = await (await browser.newContext()).newPage();
    for (const r of ['/', '/auth', '/showcase', `/shared/${p!.share_token}`]) findings.push(...await audit(anon, r));

    const page = await (await browser.newContext()).newPage();
    await signInAs(page, { email, password });
    const routes = [
      '/welcome', '/projects', `/projects/${p!.id}`,
      ...['overview', 'library', 'story', 'scenes', 'production', 'post', 'promos', 'pitch', 'share'].map((t) => `/studio?tab=${t}`),
      '/studio?tab=production&view=schedule', '/studio?tab=production&view=breakdown', '/studio?tab=production&view=onset', '/studio?tab=production&view=cast', '/studio?tab=production&view=crew', '/studio?tab=production&view=paperwork',
      '/editor', '/lounge', '/studio?tab=library&section=sound', '/jobs', `/jobs/${job!.id}`, '/crew', '/portfolio', '/profile', '/settings', '/admin',
      '/today', '/community', '/hub', '/hub/help', '/cast', '/split', '/cavern', '/portfolio/manage', '/portfolios', '/terms', '/privacy', `/projects/${p!.id}/changes`,
      ...['analytics', 'audit-logs', 'brief-questions', 'budget-templates', 'channel-presets', 'crafts', 'departments', 'errors', 'formats', 'health', 'hub', 'path', 'reports', 'support', 'users'].map((a) => `/admin/${a}`),
    ];
    // AUDIT_ONLY=/split,/portfolios audits just those routes (a re-run of what was found).
    const only = process.env.AUDIT_ONLY?.split(",").filter(Boolean);
    for (const r of routes.filter((x) => !only || only.some((o) => x.startsWith(o)))) findings.push(...await audit(page, r));

    writeFileSync('e2e/keyboard-audit.json', JSON.stringify(findings, null, 1));
    const byKind = new Map<string, number>();
    for (const f of findings) byKind.set(f.kind, (byKind.get(f.kind) ?? 0) + 1);
    console.log('KEYBOARD AUDIT', Object.fromEntries(byKind), `${findings.length} findings`);
  });
});
