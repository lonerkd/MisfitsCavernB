# 2026-12-07 — Jobs J3 leftovers: the filter as a component, the board as a hook

- `components/jobs/JobsFilter.tsx`: the craft and rate filter, one `Chip` instead of four copies of the same inline style. Its chips now say `aria-pressed`. A rail on a desk; on a phone (`globals.css`) one slim 32 px row with a thin rule between crafts and rates.
- `lib/jobs/useJobsBoard.ts`: the board's data and actions (open postings, my postings and applications, apply with a notice to the poster, close with a confirm). `app/(suite)/jobs/page.tsx` keeps what it shows (tab, search, filters) and fell from 453 to about 270 lines. Behaviour is unchanged; two `any`s the page carried are typed.
- Left of Jobs J3: a shared `SearchField` (the Lounge and Studio each have their own box), and the empty and applied states.
