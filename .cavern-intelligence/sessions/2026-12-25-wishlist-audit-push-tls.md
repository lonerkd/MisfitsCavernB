# 2026-12-25: 3.85 built (the push stand-in serves HTTPS)

`e2e/support/push-tls.ts` makes a one-day certificate for 127.0.0.1 with `openssl` and adds it to `NODE_EXTRA_CA_CERTS` (merging with an
existing bundle); `playwright.config.ts` calls it only when the push keys are set; `e2e/push.spec.ts` serves the stand-in over
`node:https` with an `https://` endpoint. No product code. Checked: typecheck, lint, unit tests; a child process started after the call
trusts the certificate and gets a 201 from an HTTPS server using it. **Not run:** the spec against a local stack (no Docker in the
cloud container); CI sets no VAPID keys, so it skips there. Left open until a PC lane has run it.
