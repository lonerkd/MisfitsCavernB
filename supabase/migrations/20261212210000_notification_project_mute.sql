-- Mute one project's notifications (BACKLOG 3.53, slice 5b).
--
-- A notification now says which project it is about, so a person can mute a project and nothing from it reaches their bell or
-- their phone (an always-on kind such as a call sheet still does; the app decides that, from profiles.notification_prefs.muted).
--
-- notifications.project_id is filled by a trigger, never trusted from the caller:
--   * a writer may pass it; otherwise it is read from the link: `?project=<id>` / `&project=<id>`, `/projects/<id>`,
--     `/call/<sheet id>` (the call sheet's project), `?script=<id>` (the script's project);
--   * the project must exist and, for a signed-in writer, be one they can see (the lookups run as the caller, under RLS),
--     or it is left empty; a notification never fails to send because of it;
--   * a signed-in person cannot change it afterwards on their own rows.
-- The two database writers whose links name no project (review comments, signing answers) now pass it.

alter table public.notifications
  add column if not exists project_id uuid references public.projects(id) on delete set null;

create index if not exists notifications_project_id_idx on public.notifications (project_id);

-- One trigger function, everything inline: a signed-in caller has no access to the internal schema, so it cannot call a helper
-- there, and its lookups below run under its own RLS (SECURITY INVOKER).
create or replace function internal.notifications_project()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_signed_in boolean := current_user in ('authenticated', 'anon');
  v_id text;
begin
  if tg_op = 'UPDATE' then
    -- A signed-in person cannot move their own rows between projects; the database itself may fill an empty one (the backfill).
    if v_signed_in or new.project_id is not null then
      new.project_id := case when v_signed_in then old.project_id else new.project_id end;
      return new;
    end if;
  elsif v_signed_in then
    -- A signed-in writer's own value is not trusted: the link decides.
    new.project_id := null;
  end if;

  if new.project_id is null and new.link is not null then
    v_id := coalesce(substring(new.link from '[?&]project=([0-9a-fA-F-]{36})'),
                     substring(new.link from '^/projects/([0-9a-fA-F-]{36})'));
    begin
      if v_id is not null then
        new.project_id := v_id::uuid;
      else
        v_id := substring(new.link from '^/call/([0-9a-fA-F-]{36})');
        if v_id is not null then
          select cs.project_id into new.project_id from public.call_sheets cs where cs.id = v_id::uuid;
        else
          v_id := substring(new.link from '[?&]script=([0-9a-fA-F-]{36})');
          if v_id is not null then
            select s.project_id into new.project_id from public.scripts s where s.id = v_id::uuid;
          end if;
        end if;
      end if;
    exception
      when invalid_text_representation then
        new.project_id := null;
    end;
  end if;

  -- Must exist (and, for a signed-in writer, be visible to them): otherwise no project rather than a failed insert.
  if new.project_id is not null and not exists (select 1 from public.projects p where p.id = new.project_id) then
    new.project_id := null;
  end if;
  return new;
end;
$$;

revoke all on function internal.notifications_project() from public, anon, authenticated, service_role;

drop trigger if exists notifications_project on public.notifications;
create trigger notifications_project
  before insert or update on public.notifications
  for each row execute function internal.notifications_project();

-- The rows already sent: an update by the database itself, which the trigger above fills from each row's link.
update public.notifications set project_id = null where project_id is null;

-- Review comments and signing answers link to the Studio without naming the project: pass it.
create or replace function internal.notify_review(p_project uuid, p_version uuid, p_title text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select distinct u.id
    from (
      select created_by as id from public.item_versions where id = p_version
      union
      select creator_id from public.projects where id = p_project
    ) u
    where u.id is not null
    order by u.id
  loop
    perform pg_advisory_xact_lock(hashtextextended('notify_review:' || r.id::text, 0));
    if p_title not like 'New comment%'
       or (select count(*) from public.notifications n
            where n.user_id = r.id and n.type = 'review' and n.title like 'New comment%'
              and n.created_at > now() - interval '10 minutes') < 5 then
      insert into public.notifications (user_id, type, title, body, link, project_id)
      values (r.id, 'review', left(p_title, 200), left(p_body, 280), '/studio', p_project);
    end if;
  end loop;
end;
$$;

create or replace function internal.notify_signing(p_project uuid, p_title text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, title, body, link, project_id)
  select distinct u.id, 'signing', left(p_title, 200), left(p_body, 280), '/studio?tab=production&view=paperwork', p_project
  from (
    select creator_id as id from public.projects where id = p_project
  ) u
  where u.id is not null;
end;
$$;
