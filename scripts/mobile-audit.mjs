// A phone audit of the running app (an iPhone 15 Pro, portrait and landscape) against the local stack. For every route it saves
// a screenshot and reports: anything wider than the screen, controls under a fixed bar, text too small to read, controls smaller
// than a thumb, and — with the keyboard up (a shortened screen) — whether the focused field and its action stay reachable.
// Chromium only imitates an iPhone: real Safari (the toolbar, safe areas, the keyboard) still needs a real device.
// `--check` fails (exit 1) when any route is worse than scripts/mobile-audit-baseline.json (the CI job); `--update` rewrites the baseline from this run.
// The baseline only shrinks: fix something, run --update, commit the smaller numbers.
// `--narrow` adds a 360 x 740 phone to the run and `--only-narrow` runs just that one (the baseline holds its rows as "narrow <route>").
//   MC_LOCAL_CHROMIUM=/opt/pw-browsers/chromium PLAYWRIGHT_BASE_URL=http://localhost:3000 node scripts/mobile-audit.mjs [outDir]
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices } from 'playwright';
import { createClient } from '@supabase/supabase-js';
import { compareToBaseline, metrics, normRoute } from './mobile-audit-ratchet.mjs';

const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const ARGS = process.argv.slice(2);
const CHECK = ARGS.includes('--check'), UPDATE = ARGS.includes('--update');
const OUT = ARGS.find((a) => !a.startsWith('--')) || 'mobile-audit';
const BASELINE = new URL('./mobile-audit-baseline.json', import.meta.url);
mkdirSync(OUT, { recursive: true });
const s = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
const admin = createClient(s.API_URL, s.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const TAG = Date.now().toString(36), EMAIL = `phone.${TAG}@journey.test`, PASSWORD = randomUUID();
const user = (await admin.auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true, user_metadata: { username: `phone${TAG}` } })).data.user;
const project = (await admin.from('projects').insert({ title: `Phone ${TAG}`, creator_id: user.id }).select('id').single()).data;
const script = (await admin.from('scripts').insert({ title: 'Kitchen', content: 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n\nEXT. STREET - DAY\n\nJO\nGo.\n', project_id: project.id, created_by: user.id, last_edited_by: user.id }).select('id').single()).data;

const shareToken = `ph${TAG}${randomUUID().replace(/-/g, '').slice(0, 10)}`;
await admin.from('projects').update({ visibility: 'link', share_token: shareToken }).eq('id', project.id);

const ROUTES = [
  '/', '/call', '/projects', `/projects/${project.id}`, `/studio?project=${project.id}`,
  `/studio?project=${project.id}&tab=scenes`, `/studio?project=${project.id}&tab=production`, `/studio?project=${project.id}&tab=library`,
  `/studio?project=${project.id}&tab=post`, `/studio?project=${project.id}&tab=share`,
  `/editor?script=${script.id}`, '/lounge', '/crew', '/jobs', '/profile', '/settings', `/studio?project=${project.id}&tab=library&section=sound`, '/portfolio', '/welcome',
  // Added 2026-11-21: the phone-critical surfaces the audit skipped.
  '/hub', '/today', '/cavern', '/split', '/showcase', '/portfolios', '/auth', `/shared/${shareToken}`,
  `/direct/${project.id}`, `/studio?project=${project.id}&tab=production&view=onset`, `/studio?project=${project.id}&tab=production&view=callsheets`,
];

// A dark device: the audit's baseline was taken on Misfit, and with no saved choice the app follows the device (headless is light).
const base = { ...devices['iPhone 15 Pro'], colorScheme: 'dark' };
const MODES = [
  { name: 'portrait', ctx: { ...base } },
  { name: 'landscape', ctx: { ...base, viewport: { width: 852, height: 393 }, screen: { width: 852, height: 393 } } },
  // The narrow phone (360 x 740, a small Android): opt-in with --narrow (alone: --only-narrow) so the default run and the CI job keep their time.
  { name: 'narrow', ctx: { ...base, viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } } },
].filter((m) => (ARGS.includes('--only-narrow') ? m.name === 'narrow' : m.name !== 'narrow' || ARGS.includes('--narrow')));

const measure = () => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const visible = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0'; };
  const out = { wide: [], small: [], tiny: [], hiddenUnderBar: [], scrollsSideways: document.documentElement.scrollWidth > vw + 1 };
  const bars = [...document.querySelectorAll('*')].filter((el) => { const cs = getComputedStyle(el); return cs.position === 'fixed' && visible(el) && el.getBoundingClientRect().height > 30 && el.getBoundingClientRect().width > vw * 0.5 && cs.pointerEvents !== 'none'; });
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const label = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ')[0]} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`;
    const interactive = el.matches('a[href],button,[role=button],input,select,textarea,[role=tab]');
    if (r.right > vw + 1 && r.left < vw) {
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX) && p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; } }
      if (!clipped && getComputedStyle(el).position !== 'fixed') out.wide.push(`${label} +${Math.round(r.right - vw)}px`);
    }
    // A link's tappable area can reach past its text (a ::after with negative offsets): count it. Apple's target is 44 pt; a text link
    // may be narrower (24 pt, WCAG 2.5.8) because a sentence sets its width.
    let tall = r.height, wide = r.width;
    if (el.matches('a[href]')) { const a = getComputedStyle(el, '::after'); if (a.content !== 'none' && a.position === 'absolute') { tall = r.height - (parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0); wide = r.width - (parseFloat(a.left) || 0) - (parseFloat(a.right) || 0); } }
    const minWide = el.matches('a[href]') ? 24 : 44;
    if (interactive && (wide < minWide || tall < 44) && r.width > 0 && !el.closest('[aria-hidden=true]') && !(el.matches('a') && el.closest('p,li') && r.height >= 20)) out.small.push(`${label} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 11) out.tiny.push(`${label} ${getComputedStyle(el).fontSize}`);
    if (interactive && r.top >= 0 && r.bottom <= vh) {
      for (const b of bars) { if (b.contains(el)) continue; const br = b.getBoundingClientRect(); if (r.bottom > br.top + 4 && r.top < br.bottom - 4 && r.left < br.right && r.right > br.left && getComputedStyle(b).zIndex !== 'auto') { out.hiddenUnderBar.push(`${label} under ${b.tagName.toLowerCase()}.${String(b.className).split(' ')[0]}`); break; } }
    }
  }
  const cut = (a) => [...new Set(a)].slice(0, 12);
  // Chrome height: the fixed bars a page carries at rest (island/pill, top
  // bars), as px and as a share of the viewport — the workspace number the
  // Apple scale audit tracks per page. Report-only; the ratchet counts stay.
  const chromePx = Math.round(bars.reduce((n, b) => n + Math.min(b.getBoundingClientRect().height, vh), 0));
  return { ...out, wide: cut(out.wide), small: cut(out.small), tiny: cut(out.tiny), hiddenUnderBar: cut(out.hiddenUnderBar), chromePx, chromePct: Math.round((chromePx / vh) * 1000) / 10, counts: { wide: out.wide.length, small: out.small.length, tiny: out.tiny.length, hiddenUnderBar: out.hiddenUnderBar.length } };
};

const report = [];
let browser;
try {
browser = await chromium.launch(process.env.MC_LOCAL_CHROMIUM ? { executablePath: process.env.MC_LOCAL_CHROMIUM } : {});
for (const mode of MODES) {
  const ctx = await browser.newContext(mode.ctx);
  // Chromium cannot raise an iOS keyboard: fake the only thing the app reads for it, `visualViewport`.
  await ctx.addInitScript(() => {
    window.__kb = 0;
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => ({ get height() { return window.innerHeight - window.__kb; }, offsetTop: 0, addEventListener() {}, removeEventListener() {} }) });
    window.__setKb = (n) => { window.__kb = n; window.dispatchEvent(new Event('resize')); };
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/auth`);
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 30000 }).catch(() => {});
  for (const route of ROUTES) {
    const slug = `${mode.name}-${route.replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}`;
    let entry = { mode: mode.name, route };
    // A route that fails to load once (a slow build on a loaded runner) is tried a second time before it counts as an error.
    for (let attempt = 0; attempt < 2; attempt++) {
    entry = { mode: mode.name, route };
    try {
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(2500);
      Object.assign(entry, await page.evaluate(measure));
      await page.screenshot({ path: `${OUT}/${slug}.png` });
      // The keyboard: shorten the screen the way iOS does, focus the first text field, and see whether it, and the nearest button, are on screen.
      const field = page.locator('textarea:visible, input[type=text]:visible, input:not([type]):visible, input[type=search]:visible, input[type=email]:visible').first();
      if (await field.count()) {
        await field.scrollIntoViewIfNeeded().catch(() => {});
        await field.focus({ timeout: 3000 }).catch(() => {});
        const kb = mode.name === 'landscape' ? 200 : 336;
        await page.evaluate((n) => window.__setKb(n), kb);
        await page.waitForTimeout(1200);
        entry.keyboard = await page.evaluate(() => {
          const el = document.activeElement; if (!el || el === document.body) return { focused: false };
          const r = el.getBoundingClientRect(), vh = window.innerHeight - window.__kb;
          const own = el.closest('form') || el.closest('[role=dialog]');
          const form = own || el.parentElement?.parentElement;
          // The action is the form's (or dialog's) own button. Outside one, only an explicit submit counts: a page's other buttons (an empty state's action beside a search box) are not what the keyboard must keep reachable, and the shared Button carries no type.
          const act = form ? [...form.querySelectorAll(own ? 'button[type=submit],button:not([type])' : 'button[type=submit]')].find((b) => b.offsetParent) : null;
          const ar = act ? act.getBoundingClientRect() : null;
          return { focused: true, inView: r.top >= 0 && r.bottom <= vh, actionInView: ar ? ar.top >= 0 && ar.bottom <= vh : null, action: act ? (act.getAttribute('aria-label') || act.textContent || '').trim().slice(0, 24) : null, top: Math.round(r.top), bottom: Math.round(r.bottom), screen: vh, name: `${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').slice(0, 30)}` };
        });
        await page.screenshot({ path: `${OUT}/${slug}-keyboard.png` });
        await page.evaluate(() => window.__setKb(0));
      }
    } catch (e) { entry.error = String(e).slice(0, 200); }
    if (!entry.error) break;
    }
    report.push(entry);
  }
  await ctx.close();
}
} finally {
  await browser?.close();
  await admin.from('scripts').delete().eq('id', script.id); await admin.from('projects').delete().eq('id', project.id); await admin.auth.admin.deleteUser(user.id);
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
for (const r of report) {
  const c = r.counts || {};
  console.log(`${r.mode.padEnd(9)} ${r.route.slice(0, 52).padEnd(52)} ${r.error ? 'ERROR ' + r.error : `wide ${c.wide} small ${c.small} tiny ${c.tiny} underBar ${c.hiddenUnderBar} chrome ${r.chromePx ?? '?'}px/${r.chromePct ?? '?'}%${r.scrollsSideways ? ' SIDEWAYS' : ''}${r.keyboard && r.keyboard.focused && !r.keyboard.inView ? ' KEYBOARD-HIDES-FIELD' : ''}${r.keyboard && r.keyboard.actionInView === false ? ` KEYBOARD-HIDES-ACTION(${r.keyboard.action})` : ''}`}`);
}

// ── The ratchet (the comparison lives in mobile-audit-ratchet.mjs so a test can prove it fails when something gets worse) ──
const current = {};
for (const r of report) current[`${r.mode} ${normRoute(r.route)}`] = metrics(r);
if (UPDATE) {
  // A run of some modes keeps the baseline rows of the modes it did not run.
  const ran = new Set(report.map((r) => r.mode));
  const kept = existsSync(BASELINE) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(BASELINE, 'utf8'))).filter(([k]) => !ran.has(k.split(' ')[0]))) : {};
  const next = { ...kept, ...current };
  writeFileSync(BASELINE, JSON.stringify(next, null, 1) + '\n');
  console.log(`\nBaseline written: ${Object.keys(next).length} route views (${Object.keys(current).length} from this run).`);
} else if (CHECK) {
  const { worse, better } = compareToBaseline(current, existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {});
  if (worse.length) { console.error(`\nThe phone audit got worse:\n  ${worse.join('\n  ')}\nFix it, or (if it is deliberate) say why and run: node scripts/mobile-audit.mjs --update`); process.exit(1); }
  console.log(`\nThe phone audit holds against the baseline${better ? ` (${better} view(s) are better: run --update to lock that in)` : ''}.`);
}
