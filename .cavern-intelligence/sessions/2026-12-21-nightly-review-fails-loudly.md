# 2026-12-21: the nightly review says why when its Claude step is refused

- **Built:** when the Claude step fails, a new step runs `scripts/nightly-review-failure.mjs` (frozen from the checkout with the posting script, so a run cannot change it). It reads the execution file and `classifyFailure` (`scripts/nightly-review-lib.mjs`) decides: **refused** (one turn or fewer, cost 0, no model usage: the call never reached a model, so the cause is the owner's `CLAUDE_CODE_OAUTH_TOKEN` or its usage limit, not the prompt or the workflow), **ran** (a model ran and the run then failed; prints the result text) or **unknown** (no result line). It writes one `::error` annotation and a section in the job summary, so the cause shows on the run page without opening the log.
- **Not done, by instruction:** no token renewal, no secret change. A refused run still fails the job (that is the loud part) and posts no issue.
- **Tests:** `lib/ci/nightly-review.test.ts` gains three (refusal, a run that used a model, no result line); the script run on a missing file prints the unknown annotation.
- **Not verified:** the step on a real failing run in Actions; the workflow change is read, not run.
