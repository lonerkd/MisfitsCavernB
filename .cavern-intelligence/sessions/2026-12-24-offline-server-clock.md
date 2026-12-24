# 2026-12-24: offline, a wrong device clock (BACKLOG 3.65 (5))

- **Reproduced** (`lib/offline/write-queue-clock.test.ts`): the stale guard used the device's time. An hour slow refused a good offline edit; an hour fast let it overwrite a newer online change.
- **Fixed** in `lib/offline/write-queue.ts`: online requests note the reply's `Date` header; a difference over 30 s is kept on the device (`mc:clock-skew`) and applied to the guard only. `at` stays the device's time.
- The browser can read `Date` cross-origin on the local stack; not checked against production's gateway. If it were hidden, behaviour is as before.
- A clock changed while offline is not seen until the next online request.

**Verified:** see the PR's Verified line.
