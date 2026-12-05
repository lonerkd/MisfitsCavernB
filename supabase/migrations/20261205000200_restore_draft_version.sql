-- Undo for deleting a review draft (BACKLOG 3.60). A version is numbered and snapshotted by the database and the client may insert
-- only three columns, so a deleted draft cannot be put back from the browser, and must not be: a client that could write a snapshot
-- could forge what was "sent" for review. Instead the database keeps what it deleted, for a day, where no client can read it, and one
-- function puts that exact row (same id, number and snapshot) and its team comments back for someone who shapes the project.
--
--   internal.deleted_draft_versions   the draft row and its comments as jsonb, written by a trigger when a draft is deleted by hand
--                                     (not when a project or script is deleted, which must leave nothing behind; and a project or
--                                     script deleted later takes it by foreign key); pruned after a day, also when a restore is asked.
--                                     Row level security on, no policy, no grant: only the definer functions below touch it.
--   public.restore_draft_version(id)  definer; the caller must shape the project; reinserts the row and its comments, and removes the
--                                     tombstone. Refuses (23505) when a newer version has taken the number, and (23503) when the
--                                     script is gone.

CREATE TABLE internal.deleted_draft_versions (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  script_id uuid NOT NULL REFERENCES public.scripts(id) ON DELETE CASCADE,
  version jsonb NOT NULL,
  comments jsonb NOT NULL DEFAULT '[]'::jsonb,
  deleted_by uuid,
  deleted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE internal.deleted_draft_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE internal.deleted_draft_versions FROM PUBLIC, anon, authenticated;
-- The foreign keys mean a project or script deleted later takes what was kept of its drafts with it (the words never outlive the script).
CREATE INDEX deleted_draft_versions_project_idx ON internal.deleted_draft_versions (project_id);
CREATE INDEX deleted_draft_versions_script_idx ON internal.deleted_draft_versions (script_id);

CREATE FUNCTION internal.item_versions_keep_draft()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from internal.deleted_draft_versions where deleted_at < now() - interval '1 day';
  -- Only a draft deleted on its own: when the project or the script is going too, this is a cascade and nothing is kept.
  if old.status = 'draft'
     and exists (select 1 from public.projects where id = old.project_id)
     and exists (select 1 from public.scripts where id = old.script_id) then
    insert into internal.deleted_draft_versions (id, project_id, script_id, version, comments, deleted_by)
    values (
      old.id, old.project_id, old.script_id, to_jsonb(old),
      coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.review_comments c where c.version_id = old.id), '[]'::jsonb),
      (select auth.uid())
    )
    on conflict (id) do update set version = excluded.version, comments = excluded.comments, deleted_by = excluded.deleted_by, deleted_at = now();
  end if;
  return old;
end;
$function$;
REVOKE ALL ON FUNCTION internal.item_versions_keep_draft() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER item_versions_keep_draft BEFORE DELETE ON public.item_versions
  FOR EACH ROW EXECUTE FUNCTION internal.item_versions_keep_draft();

-- The prepare trigger numbers and snapshots every insert. The restore function says, for its own transaction only, which id it is
-- putting back; that one row keeps the number and snapshot it had. A client cannot set this: no exposed function sets a setting.
CREATE OR REPLACE FUNCTION internal.item_versions_prepare()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  s record;
begin
  if current_setting('mc.restoring_version', true) = new.id::text then
    return new;
  end if;
  select content, project_id into s from public.scripts where id = new.script_id;
  if not found or s.project_id is distinct from new.project_id then
    raise exception 'That script is not in this project' using errcode = '23514';
  end if;
  new.number := coalesce((select max(number) from public.item_versions where script_id = new.script_id), 0) + 1;
  new.snapshot := coalesce(s.content, '');
  new.status := 'draft';
  new.sent_at := null;
  new.guest_decision := null;
  new.guest_decided_at := null;
  new.guest_name := null;
  new.confirmed_at := null;
  new.confirmed_by := null;
  return new;
end;
$function$;

CREATE FUNCTION public.restore_draft_version(p_version uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  t internal.deleted_draft_versions;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from internal.deleted_draft_versions where deleted_at < now() - interval '1 day';
  select * into t from internal.deleted_draft_versions where id = p_version for update;
  if not found then
    raise exception 'There is no deleted draft to put back' using errcode = 'P0002';
  end if;
  if not internal.can_shape_project(t.project_id) then
    raise exception 'Only someone who shapes the project can put a draft back' using errcode = '42501';
  end if;
  -- The numbering trigger's check is skipped for the restored row, so make it here.
  if not exists (select 1 from public.scripts where id = t.script_id and project_id = t.project_id) then
    raise exception 'That script is not in this project any more' using errcode = '23503';
  end if;
  perform set_config('mc.restoring_version', p_version::text, true);
  -- A person whose account went while the draft was kept is no longer in auth.users: the live rows would have had that reference set
  -- to null (ON DELETE SET NULL), so do the same here instead of failing on the foreign key.
  insert into public.item_versions
    select (r).* from (
      select jsonb_populate_record(null::public.item_versions,
        t.version
        || jsonb_build_object('created_by', case when exists (select 1 from auth.users u where u.id = nullif(t.version->>'created_by', '')::uuid) then t.version->'created_by' else 'null'::jsonb end)
        || jsonb_build_object('confirmed_by', case when exists (select 1 from auth.users u where u.id = nullif(t.version->>'confirmed_by', '')::uuid) then t.version->'confirmed_by' else 'null'::jsonb end)
      ) as r
    ) x;
  insert into public.review_comments
    select (c).* from (
      select jsonb_populate_record(null::public.review_comments,
        e || jsonb_build_object('author_id', case when exists (select 1 from auth.users u where u.id = nullif(e->>'author_id', '')::uuid) then e->'author_id' else 'null'::jsonb end)
      ) as c
      from jsonb_array_elements(t.comments) e
    ) y;
  perform set_config('mc.restoring_version', '', true);
  delete from internal.deleted_draft_versions where id = p_version;
  return p_version;
end;
$function$;
REVOKE ALL ON FUNCTION public.restore_draft_version(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_draft_version(uuid) TO authenticated;

-- The kept words are not left to the next delete or restore to expire: an hourly job removes what is over a day old, whatever else happens.
SELECT cron.schedule('prune-deleted-draft-versions', '20 * * * *', $$delete from internal.deleted_draft_versions where deleted_at < now() - interval '1 day'$$);
