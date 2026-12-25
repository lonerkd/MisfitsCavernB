# 2026-12-25: BACKLOG §4 audited against main; 3.85 built

**3.85 built:** `e2e/support/push-tls.ts` makes a one-day certificate for 127.0.0.1 with `openssl` and adds it to `NODE_EXTRA_CA_CERTS`
(merging with an existing bundle); `playwright.config.ts` calls it only when the push keys are set; `e2e/push.spec.ts` serves the
stand-in over `node:https` with an `https://` endpoint. No product code. Checked here: typecheck and lint; a child process started
after the call trusts the certificate and gets a 201 from an HTTPS server using it. **Not run:** the spec itself against a local stack
(no Docker in this container); CI sets no VAPID keys, so it skips there.

**Closed, built:** 3.26 (a template is chosen, applied and reported on, and its beats survive a reload: `e2e/story-structure-apply.spec.ts`);
its one extra, branching structures for games, moved to 3.25's Left.
**Closed, stale:** 3.24 (retired by the owner 2026-11-22; the entry was kept "for the record").
**Moved to the owner / outside service:** none closed; the §4 items that wait on an owner call, paid service or real device keep their text.
