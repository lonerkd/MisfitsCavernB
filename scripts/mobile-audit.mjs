// A phone audit of the running app (an iPhone 15 Pro, portrait and landscape) against the local stack. For every route it saves
// a screenshot and reports: anything wider than the screen, controls under a fixed bar, text too small to read, controls smaller
// than a thumb, and — with the keyboard up (a shortened screen) — whether the focused field and its action stay reachable.
// Chromium only imitates an iPhone: real Safari (the toolbar, safe areas, the keyboard) still needs a real device.
// `--check` fails (exit 1) when any route is worse than scripts/mobile-audit-baseline.json (the CI job); `--update` rewrites the baseline from this run.
// The baseline only shrinks: fix something, run --update, commit the smaller numbers.
// `--narrow` adds a 360 x 740 phone to the run and `--only-narrow` runs just that one (rows: "narrow <route>"); `--states` adds what sits behind a tap (`--only-states` just those: a tool opened, the island, the palette, a sheet or dialog; rows "narrow <route>#<state>").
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
const script = (await admin.from('scripts').insert({ title: 'Kitchen', content: 'INT. KITCHEN - NIGHT\n\nMAYA\nStill up.\n\nEXT. STREET - DAY\n\nJO\nGo.\n\nINT. HALL - DAY\n\nMAYA\nWait.\n', project_id: project.id, created_by: user.id, last_edited_by: user.id }).select('id').single()).data;

// S3 (pack 52): the Casting Board and the Schedule need rows to show anything past their empty state: three scenes over two dated shoot days and four candidates.
await admin.from('scenes').insert([
  { project_id: project.id, script_id: script.id, ordinal: 0, scene_number: 1, title: 'INT. KITCHEN - NIGHT', heading: 'INT. KITCHEN - NIGHT', location: 'Kitchen', shoot_day: 1 },
  { project_id: project.id, script_id: script.id, ordinal: 1, scene_number: 2, title: 'EXT. STREET - DAY', heading: 'EXT. STREET - DAY', location: 'Street', shoot_day: 1 },
  { project_id: project.id, script_id: script.id, ordinal: 2, scene_number: 3, title: 'INT. HALL - DAY', heading: 'INT. HALL - DAY', location: 'Hall', shoot_day: 2 },
]);
await admin.from('shoot_days').insert([{ project_id: project.id, day_number: 1, shoot_date: '2027-03-01' }, { project_id: project.id, day_number: 2, shoot_date: '2027-03-02' }]);
await admin.from('casting_candidates').insert(['Ada Lind', 'Bo Carter', 'Cy Okafor', 'Di Moreau'].map((name, i) => ({ project_id: project.id, created_by: user.id, name, character_name: i < 2 ? 'MAYA' : 'JO', status: ['shortlisted', 'callback', 'shortlisted', 'passed'][i], note: 'Reel looked strong; free on both dates.' })));

// A long script (pack 52 S6): sixty scenes with dialogue, parentheticals, transitions, a long character name and a line with no break
// in it, so the editor's margins and bars are measured with a page that scrolls, not with two scenes.
const longContent = Array.from({ length: 60 }, (_, i) => [
  `${i % 2 ? 'EXT' : 'INT'}. LOCATION NUMBER ${i + 1} WITH A FAIRLY LONG PLACE NAME - ${i % 3 ? 'DAY' : 'NIGHT'}`, '',
  `Maya crosses the room with a kettle and a long list of things to say about scene ${i + 1}, none of them kind. https://example.com/a/very/long/address/with/no/break/in/it/${i}`, '',
  'MAYA-ELIZABETH OF THE NORTHERN VALLEY', '(under her breath)', `Still up, and still not sure this is the right house, line ${i + 1}.`, '',
  'JO', `Go. Go now, before the lights come on in number ${i + 1}.`, '',
  ...(i % 5 === 4 ? ['CUT TO:', ''] : []),
].join('\n')).join('\n');
const longScript = (await admin.from('scripts').insert({ title: 'Long', content: longContent, project_id: project.id, created_by: user.id, last_edited_by: user.id }).select('id').single()).data;

const shareToken = `ph${TAG}${randomUUID().replace(/-/g, '').slice(0, 10)}`;
await admin.from('projects').update({ visibility: 'link', share_token: shareToken }).eq('id', project.id);

// Something in the Lounge and a call sheet for today, so the states that need a thread of messages and an On set day have them (pack 52 S7, S8).
const chan = (await admin.from('channels').insert({ project_id: project.id, name: 'phone-audit', type: 'text', audience: 'team', is_private: false, created_by: user.id }).select('id').single()).data;
if (chan) {
  await admin.from('channel_members').insert({ channel_id: chan.id, user_id: user.id, can_post: true, can_manage: true });
  const lines = ['Call time is 6:30, coffee at the truck.', 'Can someone confirm the second unit has the wide lens for the ridge, and the drone permit is printed and in the grip truck?', 'On my way.', 'Lunch moves to 1:15 if the light holds. Otherwise we break when the sun goes behind the ridge, so keep the plates ready.', 'Thanks all.', 'Reminder: https://example.com/a/very/long/link/that/keeps/going/and/going/and/going/without/a/break/for/the/phone', 'Copy.', 'Wrap at 7, everyone out by 8.'];
  await admin.from('messages').insert(lines.map((content) => ({ sender_id: user.id, content, channel_uuid: chan.id, reactions: {} })));
}
const today = new Date().toISOString().slice(0, 10);
await admin.from('call_sheets').insert({ project_id: project.id, shoot_day: 1, shoot_date: today });

const ROUTES = [
  '/', '/call', '/projects', `/projects/${project.id}`, `/studio?project=${project.id}`,
  `/studio?project=${project.id}&tab=scenes`, `/studio?project=${project.id}&tab=production`, `/studio?project=${project.id}&tab=library`,
  `/studio?project=${project.id}&tab=post`, `/studio?project=${project.id}&tab=share`,
  `/editor?script=${script.id}`, '/lounge', '/crew', '/jobs', '/profile', '/settings', `/studio?project=${project.id}&tab=library&section=sound`, '/portfolio', '/welcome',
  // Added 2026-11-21: the phone-critical surfaces the audit skipped.
  '/hub', '/today', '/cavern', '/split', '/showcase', '/portfolios', '/auth', `/shared/${shareToken}`,
  `/direct/${project.id}`, `/studio?project=${project.id}&tab=production&view=onset`, `/studio?project=${project.id}&tab=production&view=callsheets`,
];

// With --states (pack 52 S1): what sits behind a tap. Each state opens a route, does its clicks (a name is matched as text, best effort: a
// missing control is recorded as "not found" so a renamed button cannot pass silently), then measures the screen the way a route is measured.
const P = project.id, S = `/studio?project=${P}`;
const STATES = [
  { name: 'island open', route: `${S}&tab=scenes`, clicks: [/open the island/i] },
  { name: 'tool opened: stripboard', route: `${S}&tab=production&view=stripboard`, clicks: [/open it now/i] },
  { name: 'tool opened: schedule', route: `${S}&tab=production&view=schedule`, clicks: [/open it now/i] },
  { name: 'tool opened: cast', route: `${S}&tab=production&view=cast`, clicks: [/open it now/i] },
  { name: 'tool opened: money', route: `${S}&tab=production&view=money`, clicks: [/open it now/i] },
  { name: 'tool opened: breakdown', route: `${S}&tab=production&view=breakdown`, clicks: [/open it now/i] },
  { name: 'tool opened: call sheets', route: `${S}&tab=production&view=callsheets`, clicks: [/open it now/i] },
  { name: 'tool opened: crew', route: `${S}&tab=production&view=crew`, clicks: [/open it now/i] },
  { name: 'tool opened: locations', route: `${S}&tab=production&view=locations`, clicks: [/open it now/i] },
  { name: 'cast with candidates', route: `${S}&tab=production&view=cast`, clicks: [/open it now/i, /^MAYA/], expectText: 'Ada Lind' },
  { name: 'schedule with dated days', route: `${S}&tab=production&view=schedule`, clicks: [/open it now/i], expectText: 'Mar' },
  { name: 'table tool: dood', route: `${S}&tab=production&view=dood`, clicks: [/open it now/i] },
  { name: 'table tool: readiness', route: `${S}&tab=production&view=readiness`, clicks: [/open it now/i] },
  { name: 'table tool: continuity', route: `${S}&tab=production&view=continuity`, clicks: [/open it now/i] },
  { name: 'table tool: paperwork', route: `${S}&tab=production&view=paperwork`, clicks: [/open it now/i] },
  { name: 'table tool: po', route: `${S}&tab=production&view=po` },
  { name: 'table tool: permit', route: `${S}&tab=production&view=permit`, clicks: [/open it now/i] },
  { name: 'table tool: transport', route: `${S}&tab=production&view=transport`, clicks: [/open it now/i] },
  { name: 'table tool: catering', route: `${S}&tab=production&view=catering`, clicks: [/open it now/i] },
  { name: 'table tool: rehearsal', route: `${S}&tab=production&view=rehearsal`, clicks: [/open it now/i] },
  { name: 'table tool: editorial', route: `${S}&tab=production&view=editorial` },
  { name: 'settings: notifications', route: '/settings', clicks: [/notifications/i] },
  { name: 'settings: account', route: '/settings', clicks: [/account|privacy|appearance/i] },
  { name: 'profile: projects panel', route: '/profile', clicks: [/^\d+\s*Projects/i] },
  { name: 'profile: scripts panel', route: '/profile', clicks: [/^\d+\s*Scripts/i] },
  { name: 'search palette', route: `${S}&tab=scenes`, keys: ['Control+k'] },
  { name: 'editor: view sheet', route: `/editor?script=${script.id}`, clicks: [/^view/i] },
  { name: 'editor: search', route: `/editor?script=${script.id}`, keys: ['Control+k'] },
  { name: 'editor: long script', route: `/editor?script=${longScript.id}`, wait: 4000 },
  { name: 'editor: long script, scrolled', route: `/editor?script=${longScript.id}`, wait: 4000, scroll: 0.5 },
  { name: 'editor: long script, view sheet', route: `/editor?script=${longScript.id}`, wait: 4000, clicks: [/^view/i] },
  { name: 'editor: long script, search', route: `/editor?script=${longScript.id}`, wait: 4000, keys: ['Control+k'] },
  { name: 'projects: new project', route: '/projects', clicks: [/new project|create project|start a project/i] },
  { name: 'lounge: channel menu', route: '/lounge', clicks: [/channels|menu/i] },
  // S7: a thread of messages (long lines, a long link), and the composer with the keyboard up.
  { name: 'lounge: a thread', route: '/lounge', clicks: [/phone-audit/i] },
  { name: 'lounge: composer with keyboard', route: '/lounge', clicks: [/phone-audit/i], kb: true },
  // S8: the On set day, and its first field with the keyboard up.
  { name: 'on set: the day', route: `${S}&tab=production&view=onset`, clicks: [/open it now/i] },
  { name: 'on set: field with keyboard', route: `${S}&tab=production&view=onset`, clicks: [/open it now/i], kb: true },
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
  const out = { wide: [], small: [], tiny: [], hiddenUnderBar: [], closeOverlap: [], controlOverlap: [], scrollsSideways: document.documentElement.scrollWidth > vw + 1 };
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
      for (const b of bars) { if (b.contains(el)) continue; if (b.querySelector(':scope > canvas')) continue; /* the full-screen cave covers the page and the island on purpose: it has its own controls and a Close */ const br = b.getBoundingClientRect(); if (r.bottom > br.top + 4 && r.top < br.bottom - 4 && r.left < br.right && r.right > br.left && getComputedStyle(b).zIndex !== 'auto') { out.hiddenUnderBar.push(`${label} under ${b.tagName.toLowerCase()}.${String(b.className).split(' ')[0]}`); break; } }
    }
  }
  // A dialog's Close (or Dismiss, Cancel, ×) may not sit over the dialog's own text: the control's box is tested against every text run's box.
  for (const dlg of document.querySelectorAll('[role=dialog],[role=alertdialog]')) {
    if (!visible(dlg)) continue;
    for (const btn of dlg.querySelectorAll('button,[role=button],a[href]')) {
      const name = (btn.getAttribute('aria-label') || btn.textContent || '').trim();
      if (!/^(close|dismiss|cancel|done|×|✕)/i.test(name) || !visible(btn)) continue;
      const b = btn.getBoundingClientRect();
      const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim() || btn.contains(n) || n.parentElement.closest('[aria-hidden=true]')) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        const hit = [...range.getClientRects()].some((r) => r.width > 2 && r.height > 2 && r.left < b.right - 2 && r.right > b.left + 2 && r.top < b.bottom - 2 && r.bottom > b.top + 2);
        if (hit) { out.closeOverlap.push(`"${name.slice(0, 20)}" over "${n.textContent.trim().slice(0, 30)}"`); break; }
      }
    }
  }
  // One control may not sit over another (a label under a button, two buttons sharing a corner): every pair of visible, on-screen controls in
  // the same layer (the page, or the same fixed bar or dialog) is tested, and a pair that shares more than a quarter of the smaller box counts.
  {
    const layer = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const pos = getComputedStyle(p).position; if (pos === 'fixed' || pos === 'sticky') return p; } return null; };
    // A control scrolled out of its list's box is not on screen: its rect is cut to every clipping ancestor's box first.
    const shown = (el) => {
      let { left, top, right, bottom } = el.getBoundingClientRect();
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (![cs.overflowX, cs.overflowY].some((o) => ['auto', 'scroll', 'hidden', 'clip'].includes(o))) continue;
        const b = p.getBoundingClientRect();
        left = Math.max(left, b.left); top = Math.max(top, b.top); right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
      }
      return { left, top, right, bottom, width: right - left, height: bottom - top };
    };
    const controls = [...document.body.querySelectorAll('a[href],button,[role=button],[role=tab],input:not([type=hidden]),select,textarea')]
      .map((el) => ({ el, r: shown(el) }))
      .filter(({ el, r }) => visible(el) && r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw && !el.closest('[aria-hidden=true]') && !el.disabled)
      .map(({ el, r }) => ({ el, r, layer: layer(el) }));
    const name = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 24)}"`;
    for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i], b = controls[j];
      if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 2 || h <= 2) continue;
      // A control laid whole inside another's box (a card link with its action on top, a show-password button in its field) is a designed layer, not a collision.
      const inside = (x, y) => x.left >= y.left - 2 && x.right <= y.right + 2 && x.top >= y.top - 2 && x.bottom <= y.bottom + 2;
      if (inside(a.r, b.r) || inside(b.r, a.r)) continue;
      if (w * h > 0.25 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) out.controlOverlap.push(`${name(a.el)} over ${name(b.el)}`);
    }
  }
  const cut = (a) => [...new Set(a)].slice(0, 12);
  // Chrome height: the fixed bars a page carries at rest (island/pill, top
  // bars), as px and as a share of the viewport — the workspace number the
  // Apple scale audit tracks per page. Report-only; the ratchet counts stay.
  const chromePx = Math.round(bars.reduce((n, b) => n + Math.min(b.getBoundingClientRect().height, vh), 0));
  return { ...out, wide: cut(out.wide), small: cut(out.small), tiny: cut(out.tiny), hiddenUnderBar: cut(out.hiddenUnderBar), closeOverlap: cut(out.closeOverlap), controlOverlap: cut(out.controlOverlap), chromePx, chromePct: Math.round((chromePx / vh) * 1000) / 10, counts: { wide: out.wide.length, small: out.small.length, tiny: out.tiny.length, hiddenUnderBar: out.hiddenUnderBar.length, closeOverlap: out.closeOverlap.length, controlOverlap: out.controlOverlap.length } };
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
  for (const route of (ARGS.includes('--only-states') ? [] : ROUTES)) {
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
  if (ARGS.includes('--states') || ARGS.includes('--only-states')) for (const st of STATES) {
    const entry = { mode: mode.name, route: `${st.route}#${st.name}` };
    try {
      await page.goto(`${BASE}${st.route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(st.wait || 2500);
      if (st.scroll) await page.evaluate((f) => {
        // The page's own scroller: the tallest element that scrolls, else the window.
        const els = [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 200 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY));
        const el = els.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
        if (el) el.scrollTop = (el.scrollHeight - el.clientHeight) * f; else window.scrollTo(0, (document.documentElement.scrollHeight - window.innerHeight) * f);
      }, st.scroll);
      if (st.scroll) await page.waitForTimeout(800);
      entry.notFound = [];
      for (const re of st.clicks || []) {
        const el = page.locator('button:visible, [role=button]:visible, a:visible').filter({ hasText: re }).or(page.getByRole('button', { name: re })).first();
        if (await el.count()) { await el.click({ timeout: 3000 }).catch(() => entry.notFound.push(String(re))); await page.waitForTimeout(1200); } else entry.notFound.push(String(re));
      }
      for (const k of st.keys || []) { await page.keyboard.press(k); await page.waitForTimeout(1200); }
      if (st.kb) {
        const field = page.locator('textarea:visible, input[type=text]:visible, input:not([type]):visible, input[type=search]:visible').first();
        if (await field.count()) {
          await field.scrollIntoViewIfNeeded().catch(() => {}); await field.focus({ timeout: 3000 }).catch(() => {});
          await page.evaluate((n) => window.__setKb(n), 336); await page.waitForTimeout(1200);
          entry.keyboard = await page.evaluate(() => {
            const el = document.activeElement; if (!el || el === document.body) return { focused: false };
            const r = el.getBoundingClientRect(), vh = window.innerHeight - window.__kb;
            return { focused: true, inView: r.top >= 0 && r.bottom <= vh, actionInView: null, top: Math.round(r.top), bottom: Math.round(r.bottom), screen: vh, name: `${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').slice(0, 30)}` };
          });
        } else entry.notFound.push('a text field');
      }
      if (st.expectText && !(await page.getByText(st.expectText).first().isVisible().catch(() => false))) entry.notFound.push(`text "${st.expectText}"`);
      Object.assign(entry, await page.evaluate(measure));
      await page.screenshot({ path: `${OUT}/${mode.name}-state-${st.name.replace(/[^a-z0-9]+/gi, '_')}.png`, fullPage: !!st.expectText });
    } catch (e) { entry.error = String(e).slice(0, 200); }
    report.push(entry);
  }
  await ctx.close();
}
} finally {
  await browser?.close();
  await admin.from('scripts').delete().eq('id', script.id); await admin.from('scripts').delete().eq('id', longScript.id); await admin.from('projects').delete().eq('id', project.id); await admin.auth.admin.deleteUser(user.id);
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
for (const r of report) {
  const c = r.counts || {};
  console.log(`${r.mode.padEnd(9)} ${r.route.slice(0, 52).padEnd(52)} ${r.error ? 'ERROR ' + r.error : (r.notFound && r.notFound.length ? `NOT-FOUND ${r.notFound.join(',')} ` : '') + `wide ${c.wide} small ${c.small} tiny ${c.tiny} underBar ${c.hiddenUnderBar} overlap ${c.controlOverlap ?? 0} chrome ${r.chromePx ?? '?'}px/${r.chromePct ?? '?'}%${r.scrollsSideways ? ' SIDEWAYS' : ''}${r.keyboard && r.keyboard.focused && !r.keyboard.inView ? ' KEYBOARD-HIDES-FIELD' : ''}${r.keyboard && r.keyboard.actionInView === false ? ` KEYBOARD-HIDES-ACTION(${r.keyboard.action})` : ''}`}`);
}

// ── The ratchet (the comparison lives in mobile-audit-ratchet.mjs so a test can prove it fails when something gets worse) ──
const current = {};
for (const r of report) current[`${r.mode} ${normRoute(r.route)}`] = metrics(r);
if (UPDATE) {
  // A run of some modes or states keeps every baseline row it did not measure (a row only ever shrinks, and a route that is gone is removed by hand).
  const kept = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {};
  const next = { ...kept, ...current };
  writeFileSync(BASELINE, JSON.stringify(next, null, 1) + '\n');
  console.log(`\nBaseline written: ${Object.keys(next).length} route views (${Object.keys(current).length} from this run).`);
} else if (CHECK) {
  const { worse, better } = compareToBaseline(current, existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {});
  if (worse.length) { console.error(`\nThe phone audit got worse:\n  ${worse.join('\n  ')}\nFix it, or (if it is deliberate) say why and run: node scripts/mobile-audit.mjs --update`); process.exit(1); }
  console.log(`\nThe phone audit holds against the baseline${better ? ` (${better} view(s) are better: run --update to lock that in)` : ''}.`);
}
