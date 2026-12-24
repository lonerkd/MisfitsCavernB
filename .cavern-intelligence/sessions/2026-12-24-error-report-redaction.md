# 2026-12-24: error reports keep no share token (BACKLOG 3.14)

A crash on a share page stored the link's token in `client_errors.path` for 30 days, and a stack or message naming the URL kept it too (the path rule keeps the last segment). Messages were stored as sent. The app now redacts all three, the calendar feed link included, and both admin views redact what they show.

Migration `20261224120000_client_errors_redact_message_path` mirrors it for callers that skip the app. **Not applied** to production or staging. Constraint names without a digit now survive the long-run rule, and `?` is only stripped as a query when it has `=`.

Also noted for Lane F under BACKLOG 3.85: what reproduces the push spec's failure and what made it pass.

**Verified:** see the PR's Verified line.
