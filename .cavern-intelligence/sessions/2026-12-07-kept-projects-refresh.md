# 2026-12-07 — kept projects refresh themselves

A project kept offline held the pages and build files of the deploy it was kept under, so after a newer deploy the kept pages could start old
code with no signal. `KeptRefresher` (mounted in `ClientShell`, renders nothing) waits 15 s after a visit that has a connection, then
fetches again, one at a time, this account's projects kept a day or more ago (`lib/offline/refresh-kept.ts`, tests beside it). A failure leaves
the old copy. Not covered: a browser spec for the service worker refresh (needs the local stack, which a cloud container cannot start).
Verified: typecheck, lint, unit tests. Not verified: a real device with a service worker in production mode.
