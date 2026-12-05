-- Script branches (wishlist 4.12): a draft branched off a script keeps moving on its own, and either side can later
-- take the other's changes through a three-way merge (lib/scriptos/merge.ts). A branch is an ordinary script row in the
-- same place as its source (same project, or both personal), so every existing policy, share rule and Realtime channel
-- applies to it unchanged; these two columns only remember where it came from and the text both last agreed on.
--
--   branch_of    the script it was branched from (set when the branch is made; it can be cleared, never repointed;
--                cleared when the source is deleted, or when either side moves to another project).
--   branch_base  the common ancestor for the next merge: the source's text when the branch was made, then, after each
--                merge, the text the side that was merged in held at that moment.

alter table public.scripts
  add column branch_of uuid references public.scripts(id) on delete set null,
  add column branch_base text;

create index idx_scripts_branch_of on public.scripts using btree (branch_of) where branch_of is not null;

-- Who may branch from what: the caller's own reach decides, through the helper that already answers "can this person work
-- on this script" (a project script: anyone on the project; a personal one: its author). A script shared by link is
-- readable by anyone, but that is not enough to branch from it. Definer (like scripts_share_guard) only because the
-- helper lives in the internal schema, which signed-in callers cannot reach, and because a script that moves project
-- detaches the branches it leaves behind (rows the mover may not see). It answers for auth.uid() alone and writes nothing
-- but those two columns. Trigger-only: no grants.
create function internal.scripts_branch_guard()
  returns trigger
  language plpgsql
  security definer
  set search_path to ''
as $function$
declare
  source_project uuid;
begin
  -- A script moved to another project leaves its branches behind: each one not in the new project stops being a branch
  -- of it, so no branch link ever joins two projects.
  if tg_op = 'UPDATE' and new.project_id is distinct from old.project_id then
    update public.scripts c set branch_of = null, branch_base = null
     where c.branch_of = new.id and c.project_id is distinct from new.project_id;
  end if;
  if tg_op = 'UPDATE' and new.branch_of is not distinct from old.branch_of and new.project_id is not distinct from old.project_id then
    return new;
  end if;
  if new.branch_of is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.branch_of is distinct from new.branch_of then
    raise exception 'A branch can be detached from its script, not moved to another one' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    -- Only the project changed. A branch moved to another project on its own stops being a branch there (moving a
    -- script keeps working); one that stays beside its script stays a branch.
    if (select s.project_id from public.scripts s where s.id = new.branch_of) is distinct from new.project_id then
      new.branch_of := null;
      new.branch_base := null;
    end if;
    return new;
  end if;
  if new.branch_of = new.id then
    raise exception 'A script cannot be a branch of itself' using errcode = '22023';
  end if;
  -- The database's own work (a restore, a seed) has no caller and is not branching anything.
  if (select auth.uid()) is not null and not internal.can_access_script(new.branch_of) then
    raise exception 'You can only branch a script you work on' using errcode = '42501';
  end if;
  select s.project_id into source_project from public.scripts s where s.id = new.branch_of;
  if source_project is distinct from new.project_id then
    raise exception 'A branch stays in the same project as its script' using errcode = '22023';
  end if;
  return new;
end;
$function$;
revoke all on function internal.scripts_branch_guard() from public, anon, authenticated;

create trigger scripts_branch_guard before insert or update on public.scripts
  for each row execute function internal.scripts_branch_guard();
