# 2027-01-01 — Offline and installable closed (4.13)

**What:** the last buildable line of wishlist 4.13, and the section closed.

- **Project settings saves wait offline.** `patch_project_settings` joins the RPCs the write queue keeps on the device (`QUEUEABLE_RPCS` in `lib/offline/write-queue.ts`). It was left out on 2026-12-19 because ten callers read its answer; read again today, none does (the stages, path and packs in the production manager, the world basics, kinds, account overrides, industry rules, day length, unlock-all and guidance-off all only `await` it). The function is a shallow `||` over the project's settings, so the same patch means the same later, and a patch refused when sent (not the owner) is told like any refused change. A test in `write-queue.test.ts` fails if a caller starts reading the answer, and `patchProjectSettings` says so in its comment.
- **Closed 4.13.** Everything else was built (the editor's offline store, the global write queue, kept projects, stale copies, on-demand parts, first-open notice, bandwidth-aware refresh and outbox). The RPCs still not queued are left on purpose (`log_writing` retries itself; pins, reactions and `respond_to_*` depend on when they land; `tag_scene_element` returns a new id; `mark_lounge_read` would mark unseen messages read). The real-iPhone pass and the App Store call stay with 3.13 on BACKLOG §1.

**Verified:** `npx vitest run lib/offline` (the new queue line and the no-caller-reads-it test), typecheck, lint, the gate. Not looked at in a browser (owner's ruling, 2027-01-01).
