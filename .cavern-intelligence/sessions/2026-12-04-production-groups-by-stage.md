# Production's tools grouped by the job's flow — Dec 4, 2026

The Production tab's 43 tools were filed in six groups by kind of record
(Story & planning, Departments, Budget & docs, Shoot day, Reports & logs,
People), so post work (spotting, cues, VFX, the editorial handoff) and
writing work (Story, World) sat beside the shoot day with nothing saying
when each is used. The owner approved a plan (Dec 4) that places every
tool by stage; this is its first step, and the only one that moves no
tool and changes no URL.

- `GROUPS` is now the flow: Story & planning; Prep · plan; Prep · places
  & people; Prep · departments; Shoot · the day; Shoot · logs; After the
  shoot; Office (money, POs, claims, risk, paperwork, comms: used the
  whole way through). `VIEWS` is listed in that order.
- Two tests: the list runs a group at a time in stage order, and every
  Production view a finishing-path step opens (`FINISH_STEPS`) is under
  After the shoot.
- The next steps are in backlog 3.58, Production overhaul P0.
- The grouping lives in `lib/os/progress.ts` (`PRODUCTION_GROUPS`, `PRODUCTION_VIEW_GROUP`), and each
  tool's header eyebrow reads it, so a tool opened from the list names the same group the list does
  (Copilot caught the old eyebrows still saying "Departments" and "Reports & logs"). The test also pins
  the group names in order.
