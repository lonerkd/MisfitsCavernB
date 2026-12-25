#!/usr/bin/env node
// The merge gate: deterministic checks on what a pull request changes, the same for every author (a person, Claude, Copilot,
// another agent). It exists because the rules in RULES.md were an honour system: tests with code, docs with code, a session
// note, never editing a merged migration. A rule nothing enforces is a rule a weaker model (or a tired person) skips.
//
//   node scripts/pr-gate.mjs --base <sha> --head <sha> [--title "..."] [--body-file path]   run on a pull request
//   node scripts/pr-gate.mjs --replay <sha>                                                 run on a merged commit vs its parent
//
// Exit 1 and a list of what to fix when any check fails. Each check says how to satisfy it. A check can be waived only by
// an explicit line in the pull request description (so the waiver is visible in review): `No tests needed: <reason>`,
// `Large change: <reason>`. The script that runs in CI is read from the BASE branch, so a pull request cannot weaken it.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Source: the app, the engine, the auth gate, edge functions and the scripts CI itself runs.
const SRC = /^((app|components|lib|scripts|supabase\/functions)\/.+\.(ts|tsx|js|mjs|jsx)|proxy\.ts)$/;
const TEST = /(\.test\.(ts|tsx|mjs|js)$|^tests\/|^e2e\/)/;
const GENERATED = /^(lib\/supabase\/database\.types\.ts|supabase\/schema\.fingerprint|\.cavern-intelligence\/|package-lock\.json|eslint-suppressions\.json|performance-budget\.json|scripts\/primitive-adoption-baseline\.json)/;
const SESSIONS = /^\.cavern-intelligence\/sessions\/[^/]+\.md$/;
const MIGRATION = /^supabase\/migrations\/[^/]+\.sql$/;

export const LIMITS = { testsFromAddedLines: 60, newComponentLines: 60, largeAddedLines: 1200, largeFiles: 40, verifiedFromAddedLines: 40 };

// The end of the SQL statement starting at `from`: the first `;` outside a single-quoted string, a "quoted identifier"
// and a dollar-quoted body ($$ ... $$, $fn1$ ... $fn1$), so every body form is covered (not only dollar quotes).
export function statementEnd(sql, from) {
  for (let i = from; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'") {
      const escaped = /[eE]/.test(sql[i - 1] ?? '') && !/[A-Za-z0-9_]/.test(sql[i - 2] ?? ' '); // E'...' honours backslashes
      i++;
      while (i < sql.length && !(sql[i] === "'" && sql[i + 1] !== "'")) i += escaped && sql[i] === '\\' ? 2 : sql[i] === "'" ? 2 : 1;
    } else if (c === '/' && sql[i + 1] === '*') { const close = sql.indexOf('*/', i + 2); i = close < 0 ? sql.length : close + 1; }
    else if (c === '"') { i++; while (i < sql.length && sql[i] !== '"') i++; }
    else if (c === '$') {
      const tag = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i));
      if (tag) { const close = sql.indexOf(tag[0], i + tag[0].length); i = close < 0 ? sql.length : close + tag[0].length - 1; }
    } else if (c === '-' && sql[i + 1] === '-') { while (i < sql.length && sql[i] !== '\n') i++; }
    else if (c === ';') return i;
  }
  return sql.length;
}

/** The statement without its string, dollar-quoted and comment bodies: what is left is the header and attributes, so words in a body don't count. */
export function withoutBodies(stmt) {
  return stmt
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/(\$[A-Za-z0-9_]*\$)[\s\S]*?\1/g, ' ')
    .replace(/[eE]?'(?:[^'\\]|''|\\.)*'/g, ' ');
}

// Only a row of the §2.D allowlist table counts, not a mention elsewhere in the document.
const allowlisted = (doc, name) => {
  const m = /(^|\n)#+\s*[^\n]*definer-function allowlist[^\n]*\n([\s\S]*?)(?=\n#{1,3}\s|$)/i.exec(doc ?? '');
  const section = m ? m[2] : '';
  return section.split('\n').some((l) => l.trim().startsWith('|') && new RegExp(`\\b${name}\\b`).test(l));
};

/**
 * A waiver is a line of the pull request description: `No tests needed: <why>` / `Large change: <why>`. The reason is the
 * person's own words, at least 20 characters, so the line is read as a person writes it, one line at a time:
 *   - the label may be dressed as Markdown: a bullet (- * +), a quote (>), a heading (#), a number (1.), a task box ([x]),
 *     **bold** or _emphasis_ around it (`**Large change:** why` is the same waiver as `Large change: why`);
 *   - the label is followed by its colon on the same line (`No tests neededly:` is not a waiver);
 *   - the reason follows on that line, or alone on the next line;
 *   - lines inside a fenced code block are quoted text, not waivers;
 *   - every line is tried, so a short placeholder (`- No tests needed: tbd`) does not hide a real waiver further down;
 *   - the 20 characters are the reason itself, not the Markdown around it (closing ** do not count).
 */
export const waiver = (body, label) => {
  const lead = new RegExp(`^[ \\t>*_+#-]*(?:\\d+[.)][ \\t]+)?(?:\\[[ xX]\\][ \\t]+)?${label}[*_]*[ \\t]*:(?:[*_]+(?=[ \\t]|$))?[ \\t]*`, 'i');
  const lines = String(body ?? '').split(/\r?\n/);
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) { fenced = !fenced; continue; }
    if (fenced) continue;
    const m = lead.exec(lines[i]);
    if (!m) continue;
    let reason = lines[i].slice(m[0].length);
    if (!reason.trim()) {
      // The reason alone on the next line: but not a heading, a comment or an unticked box, which are not the author's words.
      const next = lines.slice(i + 1).find((l) => l.trim()) ?? '';
      reason = /^\s*(#|<!--|[-*+]\s*\[[ xX]\])/.test(next) ? '' : next;
    }
    reason = reason.trim().replace(/[*_]+$/, '').trim();
    if (reason.length >= 20) return reason;
  }
  return null;
};

/**
 * Lines of the description that say the change was not run, tested or looked at (check 10). The house phrasing for an
 * honest residual gap is "Not verified: <what only a real device, a person or staging can check>" — that stays allowed.
 * What fails is the same sentence naming something a session here could have done: a browser look, an e2e spec, a
 * screenshot. (Dec 5–9 audit: 30 of 78 PRs carried a "Not verified:" line and risk/high UI merged unlooked-at, because
 * the old pattern only caught a negation sitting directly against the verb, and any line mentioning staging was exempt.)
 */
const UNRUN = /\b(?:not|never|wasn['\u2019]?t|weren['\u2019]?t|haven['\u2019]?t|hasn['\u2019]?t)\s+(?:been\s+|yet\s+)?(?:run|ran|looked\s+at|tested)\b/i;
const NOT_VERIFIED_RUNNABLE = /\bnot\s+verified\b[^.\n]*\b(?:browser|e2e|specs?|look(?:ed)?|screenshot|tests?|run|ran)\b|\bno\s+(?:screenshot|browser\s+(?:look|pass|run))\b/i;
// Only what a machine here cannot reach: a real device or account, a person, the staging apply, the live site. (Not the
// bare words "real", "production", "windows" or "staging": "not run against a production build" and a line that merely
// mentions staging are admissions, not exemptions. Staging exempts only as the thing that would be checked.)
const OUT_OF_REACH = /real\s+(?:[\w-]+\s+){0,2}?(?:iphone|device|phone|android|safari|account|person|people|user|users|room|network)\b|on\s+a\s+(?:phone|device)|\b(?:on|in|against|to)\s+staging\b|staging\s+(?:apply|check|run|deploy)|\b(?:in|on|against)\s+(?:the\s+)?(?:live\s+site|production\b(?!\s+build))|on\s+windows|\bprinted\b|\ba\s+person\b|\bpractitioners?\b|\bthe\s+owner\b/i;
// A residual-gap line naming a runnable thing is only exempt when the gap itself is out of reach (a real device, the
// staging apply, a person): tacking "or on a device" onto an unlooked-at browser change does not exempt the look.
const GAP_OUT_OF_REACH = /real\s+(?:[\w-]+\s+){0,2}?(?:iphone|device|phone|android|safari|account|person|people|user|users|room|network)\b|\b(?:on|in|against|to)\s+staging\b|staging\s+(?:apply|check|run|deploy)|\b(?:in|on|against)\s+(?:the\s+)?(?:live\s+site|production\b(?!\s+build))|on\s+windows|\bprinted\b|\ba\s+person\b|\bpractitioners?\b|\bthe\s+owner\b/i;
export function unrunClaims(body) {
  const out = [];
  let fenced = false;
  for (const line of String(body ?? '').split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const admission = (UNRUN.test(line) && !OUT_OF_REACH.test(line))
      || (NOT_VERIFIED_RUNNABLE.test(line) && !GAP_OUT_OF_REACH.test(line));
    if (admission) out.push(line.trim().slice(0, 140));
  }
  return out;
}

/** ctx: { title, body, files: [{ path, status: 'A'|'M'|'D'|'R', added: string[] }], tracked: (path)=>string|null, grep: (word)=>boolean,
 *         definerDoc: string, definedTokens: Set<string> } */
export function evaluate(ctx) {
  const out = [];
  const add = (id, ok, message) => out.push({ id, ok, message });
  const files = ctx.files;
  const body = ctx.body ?? '';
  // A dependency bump is exempt only when a dependency bot opened it: the title alone is the author's to choose.
  const isDeps = /^chore\(deps/.test(ctx.title ?? '') && /^(dependabot|renovate)(\[bot\])?$/i.test(ctx.author ?? '');

  // 1. A merged migration is never edited: production has it applied, so an edit is drift. New files only.
  // Exception: a byte-identical rename of one of two files that shared a version on the base (two merged PRs picked the same
  // timestamp, so a fresh database skips the second). ctx.duplicateRenames holds both paths of such a rename, computed from git.
  const exempt = ctx.duplicateRenames ?? new Set();
  const edited = files.filter((f) => MIGRATION.test(f.path) && f.status !== 'A' && !exempt.has(f.path));
  add('migrations-append-only', edited.length === 0,
    edited.length ? `A merged migration was ${edited.map((f) => `${f.status === 'D' ? 'deleted' : 'edited'}: ${f.path}`).join('; ')}. Production has it applied; never edit one. Put the change in a new migration file.` : '');

  // 2. A new SECURITY DEFINER function in public is on the allowlist in the same PR (database-and-security.md §2.D).
  const missing = [];
  for (const f of files.filter((x) => MIGRATION.test(x.path) && x.status === 'A')) {
    const sql = f.added.join('\n');
    // The whole statement, whatever the body form (dollar-quoted, single-quoted, attributes before or after it).
    // An unqualified name is a public function (the default search path); another schema (internal.*) is not exposed.
    for (const m of sql.matchAll(/(CREATE\s+(?:OR\s+REPLACE\s+)?|ALTER\s+)FUNCTION\s+(?:"?([a-z0-9_]+)"?\.)?"?([a-z0-9_]+)"?/gi)) {
      if (m[2] && m[2].toLowerCase() !== 'public') continue;
      const stmt = withoutBodies(sql.slice(m.index, statementEnd(sql, m.index)));
      if (/SECURITY\s+DEFINER/i.test(stmt) && !allowlisted(ctx.definerDoc, m[3])) missing.push(`${m[3]} (${f.path})`);
    }
  }
  add('definer-allowlist', missing.length === 0,
    missing.length ? `New SECURITY DEFINER function(s) callable through the API are not on the allowlist: ${missing.join(', ')}. Add each, with its gate, to .cavern-intelligence/database-and-security.md §2.D.` : '');

  // 3. A new table has row level security from birth.
  const noRls = [];
  for (const f of files.filter((x) => MIGRATION.test(x.path) && x.status === 'A')) {
    const sql = f.added.join('\n');
    for (const m of sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?([a-z0-9_]+)"?\.)?"?([a-z0-9_]+)"?/gi)) {
      if (m[1] && m[1].toLowerCase() !== 'public') continue; // another schema (internal.*) is not exposed by the API
      m[1] = m[2];
      if (!new RegExp(`ALTER\\s+TABLE\\s+(?:ONLY\\s+)?(?:"?public"?\\.)?"?${m[1]}"?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, 'i').test(sql)) noRls.push(`${m[1]} (${f.path})`);
    }
  }
  add('rls-from-birth', noRls.length === 0, noRls.length ? `New table(s) without ENABLE ROW LEVEL SECURITY in the same migration: ${noRls.join(', ')}.` : '');

  // 4. Tests move with code.
  const src = files.filter((f) => SRC.test(f.path) && !TEST.test(f.path) && !GENERATED.test(f.path) && f.status !== 'D');
  const srcAdded = src.reduce((n, f) => n + f.added.length, 0);
  // A changed test counts only if it adds an assertion or a case (a test whose assertions were only removed is not coverage).
  const touchedTests = files.filter((f) => TEST.test(f.path) && f.status !== 'D' && f.added.some((l) => /\b(expect|assert|it|test)(\.(?!skip|todo|fixme)\w+)*\s*\(/.test(l)) && !f.added.some((l) => /\b(it|test|describe)\.(skip|todo|fixme)\b/.test(l)));
  const noTests = waiver(body, 'No tests needed');
  add('tests-with-code', isDeps || srcAdded < LIMITS.testsFromAddedLines || touchedTests.length > 0 || !!noTests,
    `This PR adds ${srcAdded} lines of source and changes no test (unit, tests/integration or e2e). Add one that fails without the change, or put a line "No tests needed: <why, 20+ characters>" in the description (it may be a bullet, a quote or bold, but the label and its colon must be on one line).`);

  // 5. New components come with new tests in proportion: one new test file (unit, integration or e2e spec) per five new
  // components that no existing test names. (An e2e spec drives the UI by text and rarely names the component.)
  const untested = [];
  for (const f of files.filter((x) => x.status === 'A' && /^components\/.+\.tsx$/.test(x.path) && !TEST.test(x.path) && x.added.length >= LIMITS.newComponentLines)) {
    const name = f.path.split('/').pop().replace(/\.tsx$/, '');
    if (!ctx.grep(name)) untested.push(name);
  }
  const newTestFiles = files.filter((f) => TEST.test(f.path) && f.status === 'A').length;
  const needed = Math.ceil(untested.length / 5);
  add('new-components-tested', untested.length === 0 || newTestFiles >= needed || !!noTests,
    `${untested.length} new component(s) no test names (${untested.slice(0, 8).join(', ')}${untested.length > 8 ? ', …' : ''}) and only ${newTestFiles} new test file(s) (need ${needed}). Add tests that render or drive them, or waive with "No tests needed: <why>".`);

  // 6. A session note (RULES.md rule 8). Source changes add a new file in .cavern-intelligence/sessions/. Any other change needs
  // one too unless its title is exempt, because main's scripts/check-sessions.js asks that of every merged pull request.
  const touchesSource = files.some((f) => (SRC.test(f.path) || MIGRATION.test(f.path)) && !TEST.test(f.path) && !GENERATED.test(f.path));
  const note = files.some((f) => SESSIONS.test(f.path) && f.status === 'A');
  const anyNote = files.some((f) => SESSIONS.test(f.path) && f.status !== 'D');
  // The repository squashes a one-commit pull request under that commit's subject, not the title.
  const merged = [ctx.title ?? '', ...(ctx.commits?.length === 1 ? ctx.commits : [])];
  const noteExempt = merged.every((s) => /^(docs|chore\(deps|build\(deps)/.test(s));
  add('session-note', isDeps || (touchesSource ? note : noteExempt || anyNote), 'No note in .cavern-intelligence/sessions/ (YYYY-MM-DD-slug.md, a new file for a source change): what it does, what was verified, what is left.');

  // 7. The size of the change matches a reviewable change (a 3,000-line PR titled for four things cannot be reviewed).
  const counted = files.filter((f) => !GENERATED.test(f.path) && !TEST.test(f.path));
  const lines = counted.reduce((n, f) => n + f.added.length, 0);
  const large = waiver(body, 'Large change');
  add('reviewable-size', isDeps || (lines <= LIMITS.largeAddedLines && counted.length <= LIMITS.largeFiles) || !!large,
    `${lines} added lines in ${counted.length} files (generated files and tests not counted) is more than can be reviewed under one title (limit ${LIMITS.largeAddedLines} lines / ${LIMITS.largeFiles} files). Split it, or put "Large change: <what it contains and why it is one change>" in the description (the reason is at least 20 characters; the label and its colon must be on one line).`);

  // 8. Every theme token used in new code is defined (var(--warning, #b45309) used one that was not, so it followed no theme).
  const used = new Set();
  for (const f of files.filter((x) => /\.(tsx?|css)$/.test(x.path) && !TEST.test(x.path) && !/^app\/globals\.css$/.test(x.path))) {
    for (const line of f.added) for (const m of line.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) used.add(m[1]);
  }
  const undefinedTokens = [...used].filter((t) => !ctx.definedTokens.has(t));
  add('tokens-defined', undefinedTokens.length === 0, `Token(s) used but defined nowhere: ${undefinedTokens.join(', ')}. Use one from app/globals.css (design-tokens.md).`);

  // 9. The lint baseline only shrinks: a new violation is fixed, not recorded.
  // (Skipped when the base has no baseline yet: the PR that creates it is the baseline.)
  if (ctx.suppressions?.base) {
    const grew = [];
    const { base, head } = ctx.suppressions;
    for (const [file, rules] of Object.entries(head ?? {})) for (const [rule, v] of Object.entries(rules)) {
      const before = base?.[file]?.[rule]?.count ?? 0;
      if ((v?.count ?? 0) > before) grew.push(`${file} › ${rule} (${before} → ${v.count})`);
    }
    add('lint-baseline-shrinks', grew.length === 0,
      `eslint-suppressions.json grew: ${grew.slice(0, 6).join('; ')}${grew.length > 6 ? '; …' : ''}. Fix the new violation instead of recording it. (An owner-approved baseline change is not a thing an author can grant.)`);
  }

  // 9b. The primitive-adoption baseline only shrinks (design upgrade Wave 2): raw
  // <button>/<input>/<select>/<textarea> outside components/ui is a counted debt;
  // a new one is migrated to the primitive, not recorded. Same shape as check 9.
  if (ctx.adoption?.base) {
    const grew = [];
    const { base, head } = ctx.adoption;
    for (const [file, tags] of Object.entries(head ?? {})) for (const [tag, n] of Object.entries(tags)) {
      const before = base?.[file]?.[tag] ?? 0;
      if ((n ?? 0) > before) grew.push(`${file} › <${tag}> (${before} → ${n})`);
    }
    add('adoption-baseline-shrinks', grew.length === 0,
      `scripts/primitive-adoption-baseline.json grew: ${grew.slice(0, 6).join('; ')}${grew.length > 6 ? '; …' : ''}. Use the primitive from components/ui instead of recording a new raw control.`);
  }

  // 10. What a change says about itself. Two checks, both about the description (the diff cannot say what was run):
  //   - a change to source of any size must not say it was NOT run, tested or looked at: a PR that says it is not ready is
  //     not ready. Work that is not done goes in the backlog, not in a merge. (A residual gap that only a real device, a real
  //     account, a person or staging can check is fine to name: "Not verified: a real nine-person room" is the honest sentence.)
  //   - a change of 40+ added source lines names what was run and what was seen: a `Verified: <what, 20+ characters>` line.
  const unrun = unrunClaims(body);
  // What a person sees includes style: a stylesheet change counts as app code here, and a test or e2e spec that says it was not
  // run is as much a claim as an app change that says so.
  const css = files.filter((f) => /\.css$/.test(f.path) && /^(app|components)\//.test(f.path) && f.status !== 'D');
  const cssAdded = css.reduce((n, f) => n + f.added.length, 0);
  const changesApp = src.length > 0 || css.length > 0 || files.some((f) => TEST.test(f.path) && f.status !== 'D');
  add('not-run-claims', isDeps || !changesApp || unrun.length === 0,
    `The description says it was not run, tested or looked at (${unrun[0] ?? ''}). Run it, or take that part out and put it in the backlog. A change that says it is not ready is not ready. (Only what a real device, a person or staging must check may be named as not done.)`);
  const verified = waiver(body, 'Verified');
  add('verified', isDeps || srcAdded + cssAdded < LIMITS.verifiedFromAddedLines || !!verified,
    `This PR adds ${srcAdded + cssAdded} lines of source and style and its description has no line "Verified: <what you ran and what you saw, 20+ characters>". Say what you ran (the checks, the specs, a build against the local stack) and, for anything a person sees, what you looked at in a browser.`);

  // 11. A surface change moves its e2e spec with it (owner, 2026-12-10). The scheduled suite went red
  //     20 of 23 runs mostly by lag: surfaces changed, specs kept asserting the old surface, and the
  //     breakage surfaced nights later in a pile. A PR that adds 60+ lines under app/ or components/
  //     touches an e2e spec (with a real assertion, same bar as check 4) or waives with a reason.
  const surface = files.filter((f) => /^(app|components)\//.test(f.path) && !TEST.test(f.path) && !GENERATED.test(f.path) && f.status !== 'D');
  const surfaceAdded = surface.reduce((n, f) => n + f.added.length, 0);
  // The local-stack opt-in (`test.skip(!stackEnabled, …)`) is how every spec
  // here is written; it is not a skipped test. Only an unconditional skip
  // disqualifies a spec from counting as touched.
  const touchedE2e = files.filter((f) => /^e2e\/.+\.spec\.ts$/.test(f.path) && f.status !== 'D' && f.added.some((l) => /\b(expect|assert|it|test)(\.(?!skip|todo|fixme)\w+)*\s*\(/.test(l)) && !f.added.some((l) => /\b(it|test|describe)\.(skip|todo|fixme)\b/.test(l) && !l.includes('stackEnabled')));
  const noE2e = waiver(body, 'No e2e update needed');
  add('e2e-with-surface', isDeps || surfaceAdded < LIMITS.testsFromAddedLines || touchedE2e.length > 0 || !!noE2e,
    `This PR adds ${surfaceAdded} lines under app/ or components/ and changes no e2e spec. The scheduled suite goes red by lag when surfaces move and specs don't: update the spec that drives this surface, or put a line "No e2e update needed: <why, 20+ characters>" in the description.`);

  return out;
}

// ── git plumbing ────────────────────────────────────────────────────────────
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

/** The text of many files at one commit through ONE `git cat-file --batch` (a spawn per file took minutes on a large tree). Missing files are ''. */
function showMany(ref, paths) {
  const out = new Map();
  if (!paths.length) return out;
  const r = spawnSync('git', ['cat-file', '--batch'], { input: paths.map((p) => `${ref}:${p}\n`).join(''), maxBuffer: 1024 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git cat-file failed: ${r.stderr}`);
  const buf = r.stdout;
  let at = 0;
  for (const p of paths) {
    const nl = buf.indexOf(10, at);
    const header = buf.toString('utf8', at, nl);
    at = nl + 1;
    const m = / blob (\d+)$/.exec(header);
    if (!m) { out.set(p, ''); continue; } // "<name> missing" (or not a blob)
    const size = Number(m[1]);
    out.set(p, buf.toString('utf8', at, at + size));
    at += size + 1;
  }
  return out;
}

/** The added lines of every file in one diff, by the new path (one `git diff` instead of one per file). */
function addedByPath(base, head) {
  const added = new Map();
  let cur = null;
  for (const l of git('-c', 'core.quotepath=off', 'diff', '-U0', '-M', `${base}...${head}`).split('\n')) {
    if (l.startsWith('diff --git ')) cur = null;
    else if (l.startsWith('+++ ')) { cur = l === '+++ /dev/null' ? null : l.slice(6); if (cur !== null) added.set(cur, []); }
    else if (cur !== null && l.startsWith('+')) added.get(cur).push(l.slice(1));
  }
  return added;
}
export function contextFromGit(base, head, title, body) {
  const names = git('diff', '--name-status', '-M', `${base}...${head}`).split('\n').filter(Boolean).map((l) => {
    const p = l.split('\t');
    return { status: p[0][0], path: p[p.length - 1], from: p[0][0] === 'R' ? p[1] : undefined, pure: p[0] === 'R100' };
  });
  // Both paths of a pure rename whose old version is shared by two migration files on the base (see evaluate, rule 1).
  const baseMigrations = git('ls-tree', '--name-only', base, 'supabase/migrations/').split('\n').filter((f) => MIGRATION.test(f));
  const versionOf = (f) => f.split('/').pop().split('_')[0];
  const duplicateRenames = new Set();
  for (const n of names) {
    if (n.pure && n.from && MIGRATION.test(n.from) && MIGRATION.test(n.path) && baseMigrations.filter((f) => versionOf(f) === versionOf(n.from)).length >= 2
      && !baseMigrations.some((f) => versionOf(f) === versionOf(n.path))) {
      duplicateRenames.add(n.from); duplicateRenames.add(n.path);
    }
  }
  // A rename is also a deletion of the old path (moving a migration out of supabase/migrations/ must not slip past).
  const renamedAway = names.filter((n) => n.from).map((n) => ({ path: n.from, status: 'D', added: [] }));
  const addedLines = addedByPath(base, head);
  const files = names.map(({ status, path }) => ({ path, status, added: status !== 'D' ? addedLines.get(path) ?? [] : [] })).concat(renamedAway);
  const show = (ref, p) => { try { return git('show', `${ref}:${p}`); } catch { return ''; } };
  const css = git('ls-tree', '-r', '--name-only', head).split('\n').filter((p) => /\.(css|tsx?)$/.test(p) && /^(app|components|lib)\//.test(p));
  const definedTokens = new Set();
  const cssText = showMany(head, css);
  for (const p of css) {
    const s = cssText.get(p);
    for (const m of s.matchAll(/(--[a-z0-9-]+)\s*:/gi)) definedTokens.add(m[1]);
    for (const m of s.matchAll(/['"`](--[a-z0-9-]+)['"`]\s*[:,)]/g)) definedTokens.add(m[1]); // set from code (setProperty / style objects)
  }
  const tests = git('ls-tree', '-r', '--name-only', head).split('\n').filter((p) => TEST.test(p));
  const testBodies = showMany(head, tests);
  const testText = tests.map((p) => testBodies.get(p)).join('\n');
  const parse = (ref) => { try { return JSON.parse(show(ref, 'eslint-suppressions.json') || 'null'); } catch { return null; } };
  const parseAdoption = (ref) => { try { return JSON.parse(show(ref, 'scripts/primitive-adoption-baseline.json') || 'null'); } catch { return null; } };
  const commits = git('log', '--format=%s', `${base}..${head}`).split('\n').filter(Boolean);
  return {
    title, body, files, commits, definedTokens, duplicateRenames,
    suppressions: { base: parse(base), head: parse(head) },
    adoption: { base: parseAdoption(base), head: parseAdoption(head) },
    definerDoc: show(head, '.cavern-intelligence/database-and-security.md'),
    grep: (word) => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(testText),
  };
}

export function render(results) {
  const failed = results.filter((r) => !r.ok);
  const lines = results.map((r) => `${r.ok ? 'ok  ' : 'FAIL'}  ${r.id}${r.ok ? '' : `\n      ${r.message}`}`);
  return { text: lines.join('\n'), failed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  let base = arg('--base'), head = arg('--head');
  const replay = arg('--replay');
  if (replay) { head = replay; base = `${replay}^`; }
  if (!base || !head) { console.error('usage: pr-gate.mjs --base <sha> --head <sha> [--title t] [--body-file f] | --replay <sha>'); process.exit(2); }
  const body = arg('--body-file') ? readFileSync(arg('--body-file'), 'utf8') : (process.env.PR_BODY ?? '');
  const title = arg('--title') ?? process.env.PR_TITLE ?? '';
  const author = arg('--author') ?? process.env.PR_AUTHOR ?? '';
  const { text, failed } = render(evaluate({ ...contextFromGit(base, head, title, body), author }));
  console.log(text);
  if (failed.length) { console.error(`\n${failed.length} check(s) failed.`); process.exit(1); }
  console.log('\nThe gate passes.');
}
