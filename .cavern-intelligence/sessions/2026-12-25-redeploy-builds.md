# 2026-12-25 — a hand redeploy of production always builds

**What:** `scripts/vercel-ignore.sh` skipped a production redeploy of the live commit, because nothing in the app had changed since that commit. A redeploy is how a new environment variable reaches the site (variables are read at build), so the Geoapify key the owner saved stayed unused. Now, on `main`, a redeploy of the commit already live always builds, and a change to the script itself builds once (so this merge deploys the key). Test cases added in `scripts/vercel-ignore.test.mjs`; `tools-and-access.md` §7 updated.

**Not verified:** a real Vercel redeploy with the new rule; the merge's own production build is the first one.
