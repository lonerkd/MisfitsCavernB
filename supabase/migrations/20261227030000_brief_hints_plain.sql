-- Three brief question hints seeded by 20260928020000_project_brief.sql carry an em dash, which the copy rules
-- (design-language.md) take out (BACKLOG 3.89). Rewritten in plain words. Admins can edit hints at
-- /admin/brief-questions, so each update only touches a row that still holds the seeded text.
update public.brief_questions set hint = 'Who it’s for, and what it may show.'
  where key = 'audience' and hint = 'Who it’s for — and what it may show.';
update public.brief_questions set hint = 'Sets the pace the schedule expects: how many pages a day you can shoot.'
  where key = 'budget_tier' and hint = 'Sets the pace the schedule expects — how many pages a day you can shoot.';
update public.brief_questions set hint = 'Each one needs planning, and usually someone who does it for a living.'
  where key = 'needs' and hint = 'Each one needs planning — and usually someone who does it for a living.';
