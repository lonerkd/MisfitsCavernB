# 2026-12-20: WriteView's redundant check, and why Claude review shows startup_failure

**WriteView:** the table-read bar only renders inside `tableReadLineIdx != null`, so the inner `tableReadLineIdx != null` guards (the Stop button, and the resume-or-start choice on the play button) were always true. Removed; `startTableRead` is no longer read in that file. Looked at in a browser: local Supabase stack, production build, Chromium, a throwaway spec (not committed) that starts a table read from scene 1 with `speechSynthesis.speak` stubbed: the bar shows pause, Stop and "Table Read"; pause, resume and Stop all work and the bar goes away on Stop. Local CodeQL on this tree: 28 → **27** (6 security-ish, 21 quality).

**Claude review `startup_failure`:** every `pull_request_target` run of `.github/workflows/claude-review.yml` fails at startup (88 of 88, other lanes' branches too), `issue_comment` runs succeed (12 of 12). The workflow is not touched by #1296 and it fails the same on branches that predate it. The error text is not readable with this session's token, so the cause is not found; recorded in backlog 3.84 for someone who can open the run. It is not a required check.

Verified: `tsc`, eslint on the file, vitest on components/editor, browser look as above, CodeQL re-scan. Nothing dismissed.
