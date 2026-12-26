# Contributing to The Cavern

> What the Cavern is, the owner's rulings and what to build next: [the canon](.cavern-intelligence/CANON.md).

Thanks for helping. Keep every feature real, keep the suite consistent, and leave the code
better than you found it.

## Before you start

1. Read the working rules in [`.cavern-intelligence/RULES.md`](.cavern-intelligence/RULES.md) once.
2. Read [`STATE.md`](.cavern-intelligence/STATE.md) (the handoff) and pick work from [`BACKLOG.md`](.cavern-intelligence/BACKLOG.md). That index is generated: read an item's full text, and edit it, in [`backlog-detail.md`](.cavern-intelligence/backlog-detail.md).
3. Set up with the [README](README.md) quick start.

## The rules that matter most

- **No mocks.** Every control saves real data and does what it says. If it can't yet, it doesn't ship.
- **Security in the database.** RLS on every table, through the `internal` helpers; test it as owner, crew and outsider.
- **Migrations are the schema.** New file in `supabase/migrations/`, never edit a merged one; snapshot, types and a persona test in the same PR.
- **One voice.** Feedback goes through `useToast()` and confirmation through `useConfirm()`, never `alert` or `confirm`. Write in sentence case, short and plain; see [`design-language.md`](.cavern-intelligence/design-language.md).

## Making a change

```bash
git switch -c claude/<short-name>      # never work on main
# make your change
npm run typecheck && npm run lint && npm run test
npm run test:integration               # if you touched the database
```

Open a pull request. The **title is a conventional commit** (`feat: …`, `fix(editor): …`, `docs: …`), because it becomes the commit on `main`. The required checks (`conventional`, `checks`, `database` and `gate`) must pass before a squash merge; the Vercel preview and the nightly browser journeys are not required. Update the doc that owns what you changed, add a note in `.cavern-intelligence/sessions/`, and record leftover work in `backlog-detail.md`.

## Reporting a bug or an idea

Use the issue templates. For a security problem, **don't open an issue**. Follow [`SECURITY.md`](SECURITY.md) instead.
