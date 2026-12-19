# 2026-12-19 — Security headers, robots.txt, scanner 404s, signed-in APIs

**Why:** the owner sees bots probing misfitscavern.com for `.env`, `robots.txt` and admin pages, plus DDoS attempts, and asked
for a security review (the repo is public). This PR is the code half; the settings half is in BACKLOG §1 ("Security
settings from the 2026-12-19 review").

**What the review found (2026-12-19, by reading the code, the history and the live settings):**
- Git history (1,443 commits, every branch): no live key, token or password. The one real token ever committed (Perch's
  CourtListener token, #545) was scrubbed on 2026-11-26 and was never the owner's. Usernames from Windows and Mac paths
  appear in old commits (including a 584 kB index file that #1237 takes out of the tree); a history rewrite is not worth
  it: it breaks every clone and open PR, and copies and forks already hold the old history.
- The admin screens are gated twice: `proxy.ts` sends a non-admin home, and every `admin_*` function and `set_user_admin`
  refuses a caller who is not an admin (`internal.caller_is_admin`), checked on production. No public table lacks RLS.
- Cloudflare is DNS only (the A records point at Vercel), so Cloudflare's bot and WAF features never see the traffic;
  Vercel's firewall does.
- Weak, fixed here: no `robots.txt`; only frame headers; scanner paths rendered the full 404 page through the proxy; the
  link-details and reference-search APIs answered anyone, signed in or not (a free proxy for YouTube quota).
- Weak, fixed in its own migration PR: `report_client_error` (callable with no sign-in) could add about 800 MB a day.

**What changed:**
- `next.config.js`: HSTS, nosniff, Referrer-Policy, a Permissions-Policy for unused features, a CSP of `base-uri 'self';
  object-src 'none'; form-action 'self'` everywhere (frame rules unchanged), no `X-Powered-By`. A script policy is 3.81.
- `app/robots.ts` + `lib/security/robots.ts`: every crawler (search and AI assistants) welcome on the public pages; off
  signed-in areas, share links and APIs. `app/sitemap.ts` adds the front door and the showcase.
- `proxy.ts` + `lib/security/probes.ts`: scanner paths get a bare 404 first; `/api/links` and `/api/references/*` need a
  session (401 JSON otherwise). Usernames may hold dots, so file extensions only count at the top of the site.
- Docs: `routing-and-surface.md` › Headers, crawlers and scanners.

**Verified:** `npm run typecheck`, `npm run lint` (0 errors; the 8 warnings are on `main`), `npm run test` (727 files,
5,707 tests pass), `npm run build`; `next start` and curl: every path carries the headers, `/s/…` has no frame rules,
`/.env` and `/wp-login.php` answer 404, `/u/sam.log` renders, `/api/links` signed out answers 401, robots.txt and the
sitemap read as intended.

**Not verified:** a signed-in session on a preview using reference search and link details after the change.
