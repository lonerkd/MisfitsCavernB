# 2026-12-24: the rules are read from the store once (3.79 c, second slice)

**Inventory.** The rule engine's rows (`public.path_rules`, laid over the shipped rules by `applyRuleRows`) had two readers: the project page, through `project_state.rules` (`readState`), and the portfolio's list, through its own `select` of the table with no order, on every list read. Everything else the engine reads (signals, context, answers, graph counts) already comes from `project_state`.

**Parity.**

| | project page | list, before | list, now |
|---|---|---|---|
| source | `project_state.rules` (`jsonb_agg … order by key`) | `path_rules` select, unordered | `path_rules` select, `order('key')` |
| applied by | `applyRuleRows` | same | same |
| requests | one per state read | one per list read | none within 15 s of a state read; one shared otherwise |
| on read failure | the page errors | rules in force stay | rules in force stay; the failure is not kept |
| after an admin edit | next read | next read | `saveRuleEdit` / `resetRuleEdit` forget the read: next read |

The rows and the order now match what the page applies, so `applyRuleRows`'s signature check no longer sees a "change" between the two reads. A server whose `project_state` has no `rules` still makes the list ask.

Tests: `lib/os/pathRules.test.ts` (7: order, reuse after a state read, stale, no rules in the answer, shared and fresh, failure, admin edit). No migration, no screen change.

Verified: see the PR's Verified line.
