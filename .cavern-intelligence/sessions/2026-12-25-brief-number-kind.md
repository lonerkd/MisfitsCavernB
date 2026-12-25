# 2026-12-25: an unanswered brief question changes to or from a number (BACKLOG 3.14)

On `/admin/brief-questions`, "Answer is" now offers "a number" with its range and unit, and lets a number become a choice with at least two options. Kept as they are: `target_runtime`, `shoot_days`, `target_words` (read as numbers), and a choice that is read by name, carries `implies` or `detect` rules, or that another question's `ask_when` names. No migration: the database already allows the change while unanswered.

**Verified:** see the PR's Verified line.
