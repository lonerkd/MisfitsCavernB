-- Permissions redesign, step 6: post, review and the release (plan §5.1).
--   post_cuts         add your own with post.write; change with post.write; remove your own, or any with review.approve.
--                     Locking and unlocking a cut needs review.approve (was owner-only by its first author).
--   post_items        post.write; removing a step of the finishing path stays the owner's (decision, BACKLOG 3.52)
--   post_notes        a note on a cut: your own with project.comment; resolving or removing someone's: post.write
--   transcript_lines  post.write
--   item_versions     review.request; confirming a client's decision needs review.approve (which alone may do only that)
--   review_links      review.request (read included: a link is a key outsiders use)
--   review_comments   your own, with project.comment, on a sent version you can see
--   deliverables      review.request
--   campaigns         release.write
-- A view-only member could write cuts, the finishing path, notes, transcripts, versions and campaigns before.

CREATE FUNCTION pg_temp.drop_policies(t text) RETURNS void LANGUAGE plpgsql AS $$
declare r record;
begin
  for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
    execute format('DROP POLICY %I ON public.%I', r.policyname, t);
  end loop;
end $$;

CREATE FUNCTION pg_temp.project_table(t text, cap text) RETURNS void LANGUAGE plpgsql AS $$
begin
  perform pg_temp.drop_policies(t);
  execute format('CREATE POLICY "%s read" ON public.%I FOR SELECT TO authenticated USING (internal.can_access_project(project_id))', t, t);
  execute format('CREATE POLICY "%s add" ON public.%I FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, %L))', t, t, cap);
  execute format('CREATE POLICY "%s change" ON public.%I FOR UPDATE TO authenticated USING (internal.has_capability(project_id, %L)) WITH CHECK (internal.has_capability(project_id, %L))', t, t, cap, cap);
  execute format('CREATE POLICY "%s remove" ON public.%I FOR DELETE TO authenticated USING (internal.has_capability(project_id, %L))', t, t, cap);
end $$;

-- ── Post ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('post_cuts');
CREATE POLICY "post_cuts read" ON public.post_cuts FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "post_cuts add" ON public.post_cuts FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'post.write'));
CREATE POLICY "post_cuts change" ON public.post_cuts FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'post.write') OR internal.has_capability(project_id, 'review.approve'))
  WITH CHECK (internal.has_capability(project_id, 'post.write') OR internal.has_capability(project_id, 'review.approve'));
CREATE POLICY "post_cuts remove" ON public.post_cuts FOR DELETE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'post.write')) OR internal.has_capability(project_id, 'review.approve'));

CREATE OR REPLACE FUNCTION internal.post_cuts_lock_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'DELETE' then
    -- A locked cut stays; deleting the project (a cascade, one trigger level down) takes it with the rest.
    if old.locked_at is not null and pg_trigger_depth() <= 1 then
      raise exception 'This cut is locked. Unlock it first.' using errcode = '42501';
    end if;
    return old;
  end if;

  if old.locked_at is not null then
    -- Locked: the only change allowed is unlocking it (review.approve), with nothing else touched.
    if new.locked_at is null
       and new.title is not distinct from old.title and new.url is not distinct from old.url
       and new.media_id is not distinct from old.media_id then
      perform internal.require_capability(old.project_id, 'review.approve');
      new.locked_by := null;
      return new;
    end if;
    raise exception 'This cut is locked. Unlock it first.' using errcode = '42501';
  end if;

  -- Approving a cut is not editing it: anything but the lock needs post.write (the policy lets review.approve holders update).
  if (new.title, new.url, new.media_id, new.project_id, new.created_by) is distinct from (old.title, old.url, old.media_id, old.project_id, old.created_by) then
    perform internal.require_capability(old.project_id, 'post.write');
  end if;

  if new.locked_at is distinct from old.locked_at and new.locked_at is not null then
    perform internal.require_capability(old.project_id, 'review.approve');
    new.locked_at := now();
    new.locked_by := (select auth.uid());
  else
    new.locked_by := null;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.post_cuts_lock_guard() FROM PUBLIC, anon, authenticated;

SELECT pg_temp.drop_policies('post_items');
CREATE POLICY "post_items read" ON public.post_items FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "post_items add" ON public.post_items FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, 'post.write'));
CREATE POLICY "post_items change" ON public.post_items FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'post.write')) WITH CHECK (internal.has_capability(project_id, 'post.write'));
CREATE POLICY "post_items remove" ON public.post_items FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'post.write'));
-- Owner decision (BACKLOG 3.52): a step of the finishing path is removed only by the owner.
CREATE POLICY "post_items step removal" ON public.post_items AS RESTRICTIVE FOR DELETE TO authenticated
  USING (step_key IS NULL OR internal.is_project_creator(project_id));

SELECT pg_temp.drop_policies('post_notes');
CREATE POLICY "post_notes read" ON public.post_notes FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "post_notes add" ON public.post_notes FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND resolved_at IS NULL AND internal.has_capability(project_id, 'project.comment'));
CREATE POLICY "post_notes change" ON public.post_notes FOR UPDATE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.comment')) OR internal.has_capability(project_id, 'post.write'))
  WITH CHECK ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.comment')) OR internal.has_capability(project_id, 'post.write'));
CREATE POLICY "post_notes remove" ON public.post_notes FOR DELETE TO authenticated
  USING ((created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'project.comment')) OR internal.has_capability(project_id, 'post.write'));

SELECT pg_temp.drop_policies('transcript_lines');
CREATE POLICY "transcript_lines read" ON public.transcript_lines FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "transcript_lines add" ON public.transcript_lines FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'post.write'));
CREATE POLICY "transcript_lines change" ON public.transcript_lines FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'post.write')) WITH CHECK (internal.has_capability(project_id, 'post.write'));
CREATE POLICY "transcript_lines remove" ON public.transcript_lines FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'post.write'));

-- ── Review ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.drop_policies('item_versions');
CREATE POLICY "item_versions read" ON public.item_versions FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "item_versions add" ON public.item_versions FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'review.request'));
-- review.request sends and confirms; review.approve alone may only confirm the client's decision (the guard keeps it to that).
CREATE POLICY "item_versions change" ON public.item_versions FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'review.request') OR internal.has_capability(project_id, 'review.approve'))
  WITH CHECK (internal.has_capability(project_id, 'review.request') OR internal.has_capability(project_id, 'review.approve'));
CREATE POLICY "item_versions remove" ON public.item_versions FOR DELETE TO authenticated
  USING (internal.has_capability(project_id, 'review.request') AND status = 'draft');

CREATE OR REPLACE FUNCTION internal.item_versions_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.snapshot is distinct from old.snapshot or new.number is distinct from old.number
     or new.script_id is distinct from old.script_id or new.project_id is distinct from old.project_id
     or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'A version cannot be rewritten' using errcode = '23514';
  end if;
  -- Someone who only approves (review.approve without review.request) confirms the client's decision and touches nothing else.
  if (select auth.uid()) is not null and not internal.has_capability(new.project_id, 'review.request')
     and (new.label, new.status, new.sent_at, new.guest_decision, new.guest_decided_at, new.guest_name)
         is distinct from (old.label, old.status, old.sent_at, old.guest_decision, old.guest_decided_at, old.guest_name) then
    raise exception 'That needs “Send work for review”' using errcode = '42501', hint = 'capability:review.request';
  end if;
  if new.status is distinct from old.status then
    if not (old.status = 'draft' and new.status = 'sent') then
      raise exception 'A version can only go from draft to sent' using errcode = '23514';
    end if;
    new.sent_at := now();
  end if;
  if new.confirmed_at is distinct from old.confirmed_at or new.confirmed_by is distinct from old.confirmed_by then
    if (select auth.uid()) is not null then
      perform internal.require_capability(new.project_id, 'review.approve');
    end if;
    if new.confirmed_at is not null and old.guest_decision is null then
      raise exception 'Nothing to confirm yet: the client has not decided' using errcode = '23514';
    end if;
    if new.confirmed_at is not null then
      new.confirmed_by := (select auth.uid());
      new.confirmed_at := now();
    else
      new.confirmed_by := null;
    end if;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.item_versions_guard() FROM PUBLIC, anon, authenticated;

SELECT pg_temp.drop_policies('review_links');
CREATE POLICY "review_links read" ON public.review_links FOR SELECT TO authenticated USING (internal.has_capability(project_id, 'review.request'));
CREATE POLICY "review_links add" ON public.review_links FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND internal.has_capability(project_id, 'review.request'));
CREATE POLICY "review_links change" ON public.review_links FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'review.request')) WITH CHECK (internal.has_capability(project_id, 'review.request'));
CREATE POLICY "review_links remove" ON public.review_links FOR DELETE TO authenticated USING (internal.has_capability(project_id, 'review.request'));

SELECT pg_temp.drop_policies('review_comments');
CREATE POLICY "review_comments read" ON public.review_comments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.item_versions v WHERE v.id = review_comments.version_id));
CREATE POLICY "review_comments add" ON public.review_comments FOR INSERT TO authenticated
  WITH CHECK (author_id = (SELECT auth.uid()) AND guest_name IS NULL AND link_id IS NULL
    AND EXISTS (SELECT 1 FROM public.item_versions v
                 WHERE v.id = review_comments.version_id AND v.status = 'sent' AND internal.has_capability(v.project_id, 'project.comment')));

SELECT pg_temp.drop_policies('deliverables');
CREATE POLICY "deliverables read" ON public.deliverables FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
CREATE POLICY "deliverables add" ON public.deliverables FOR INSERT TO authenticated WITH CHECK (internal.has_capability(project_id, 'review.request'));
CREATE POLICY "deliverables change" ON public.deliverables FOR UPDATE TO authenticated
  USING (internal.has_capability(project_id, 'review.request')) WITH CHECK (internal.has_capability(project_id, 'review.request'));

-- ── The release ────────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT pg_temp.project_table('campaigns', 'release.write');

-- The helpers above are for this file only (one session runs every migration).
DROP FUNCTION pg_temp.drop_policies(text);
DROP FUNCTION pg_temp.project_table(text, text);
