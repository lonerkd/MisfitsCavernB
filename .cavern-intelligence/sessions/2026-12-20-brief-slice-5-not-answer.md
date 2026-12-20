# 2026-12-20: a question can be skipped by an earlier answer (brief/guide redesign, Slice 5, part b)

**What:** `ask_when.not_answer` (`{question_key: [option ids]}`) asks a question unless one of those options was chosen; an unanswered earlier question never hides it. It is the counterpart of `ask_when.answer`, in `isAsked` (`lib/brief/core.ts`), the admin draft and its check (`lib/brief/rules.ts`: same existence checks as `answer`, no self-reference) and one more field on the Admin › Brief question row (`BriefQuestionRow`). No migration: `ask_when` is jsonb.

**Not built (Slice 5's rest, left in `backlog-detail.md`):** the facts engine measuring in the format's own unit; role and project-property conditions (they need the viewer's role threaded through every caller of `visibleQuestions`); questions that repeat per unit (the `project_brief.question` foreign key blocks `key@id`, so it needs a solo migration or per-unit answers in `project_items.fields`); role lenses.

Verified: `tsc`, lint, unit tests (`core`, `rules`, `BriefQuestionRow`: the skip line round-trips and saves as `not_answer`, an unknown option is refused).
