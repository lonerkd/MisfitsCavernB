# 2026-12-12 — A made-up demo account on staging

**Why:** the owner said yes to a demo account on staging so build threads can sign in to Vercel previews (which use staging) without touching the owner's real account or data.

**What:** `scripts/demo/account.mjs` makes the `cavern-demo` account (no stored password; a fresh one per session) and sets a password on demand; `account.test.mjs` covers it. `tools-and-access.md` §10 gains "The staging demo account": how to make it, fill it with the existing demo world, and sign in.

**Applied on staging only (not production):** the account, the 19 sample people, Salt Lines, Harbor Lights (portfolio entry), Late Checkout, Wolf Moon (archived) and the writing streak. The other base blocks and the `more` set are not applied yet.

**Not done:** screenshots of the portfolio hero (#1153) and the Studio header (#1155). The cloud browser fails Vercel's security checkpoint; the container has no Chromium. Open for the owner: a Vercel Sandbox desktop (costs sandbox usage) or a look in the owner's own browser.

**Rule kept:** nothing from the owner's real account or the owner's confidential retake project is in the demo data or the repo.
