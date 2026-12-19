# 2026-12-15 — the nightly review says why it failed

The nightly review (`nightly-review.yml`) failed on 2026-12-07, 08, 09, 11, 12 and 15, each time the same way: the Claude step ended in about half a second with `is_error: true`, no model usage and no cost, so the first request was refused before any work. The action hides everything but a numbers-only summary, so the log never said why (an expired `CLAUDE_CODE_OAUTH_TOKEN` and a usage limit on the account behind it both fit; neither is confirmed). Runs on 12-12 00:46 and 12-13 23:03 passed, which points away from a token that is simply wrong.

The Claude step now has `id: review`, and a new step, **Why the reviewer failed**, runs only when that step failed. It reads the action's `execution_file` output and prints the final result message alone: its subtype, `is_error`, and the result or error text (cut at 2,000 characters). `show_full_output: true` would also have shown it, but the action warns that it puts every message and tool result into the log, and this repository's logs are public.

Verified: the workflow parses (PyYAML; the step list reads as before plus the new step), and the `jq` filter was run against three sample execution files (a refusal with result text, an error with an `errors` list, no result message at all); each printed what it should and exited 0. Not verified: a real failed run on GitHub; the next refused night is that check.

Next: when the next nightly fails, its log names the cause. A token problem is the owner's to fix (a new `CLAUDE_CODE_OAUTH_TOKEN` secret); a usage limit may mean moving the cron away from the account's busy hours.
