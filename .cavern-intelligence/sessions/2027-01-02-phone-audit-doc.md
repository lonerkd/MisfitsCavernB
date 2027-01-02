# 2027-01-02: the phone audit's doc counts (nightly review #2075, P2)

`tools-and-access.md` said the phone audit covers 29 routes (58 views). The baseline also holds 68 `narrow` rows (the 360 x 740 phone over routes and the states behind a tap, #2045, #2051, #2053), so 126 rows. The line now says so and names `--narrow` and `--states`. Docs only; the rest of the review's items are owned by others or are STATE's migration line, which the upgrades lane keeps.

Verified: counted the baseline's rows by prefix (`portrait` 29, `landscape` 29, `narrow` 68) and read `scripts/mobile-audit.mjs`'s flags. `No e2e update needed: a documentation line only, no app surface changed.`
