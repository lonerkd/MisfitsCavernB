-- Moderation, slice 4 (BACKLOG 3.14): the suspension guard reaches the write
-- paths it still missed.
--
-- 20261121000600 and 20261121000700 put internal.moderation_write_guard on 16
-- tables. A suspended account could still react to and pin messages, invite
-- people to a crew, write production records, build and share mood boards, run
-- casting (candidates, notes, auditions, audition days, tapes, tape requests),
-- ask strangers for a credit, open channels and add people to them, and send
-- review and signing links. Each of those reaches another person, so each now
-- refuses a suspended account the same way, with the same plain sentence.
--
-- One change to the guard itself: an UPDATE that only takes something back is
-- not a new write to anyone, so it passes. That is an UPDATE where every column
-- that changed (updated_at and decided_at aside, which other triggers stamp)
-- either clears a reference (a foreign-key column set to null, which is what
-- ON DELETE SET NULL does), shrinks a list (the new array is contained in the
-- old: a deleted scene leaving a record's scene_ids), revokes a link
-- (revoked_at set where it was null), brings an expiry earlier, declines
-- (status set to 'declined': a crew invitation, a credit request) or unpins a
-- message. So a suspended person can still delete their own script when a
-- branch's `branch_of` is set to null by the foreign key, delete a scene that a
-- production record lists, cut off a review, tape or board link they sent, and
-- decline what is asked of them; a trigger that rewrites guarded rows (a
-- character rename rewriting the casting tables) is still refused.

-- Hub posts and incident updates are admin-only writes and an admin cannot be
-- suspended through the queue; they are guarded anyway, in case admin rights
-- are granted to a suspended account. Signing a document (sign_document,
-- decline_signing) is the signer answering someone else's paper, so
-- signing_requests is guarded on INSERT only.

CREATE OR REPLACE FUNCTION internal.moderation_write_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_old jsonb;
  v_new jsonb;
  v_key text;
  v_val jsonb;
  v_was jsonb;
  v_withdrawal boolean := true;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  -- Only a suspended account pays for reading the row as jsonb.
  if internal.is_suspended() then
    if tg_op = 'UPDATE' then
      v_old := to_jsonb(old);
      v_new := to_jsonb(new);
      for v_key, v_val in select key, value from jsonb_each(v_new) loop
        v_was := v_old -> v_key;
        continue when v_val is not distinct from v_was or v_key in ('updated_at', 'decided_at');
        continue when jsonb_typeof(v_val) = 'null' and exists (
          select 1 from pg_catalog.pg_constraint c
            join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
           where c.conrelid = tg_relid and c.contype = 'f' and a.attname = v_key);
        continue when jsonb_typeof(v_val) = 'array' and jsonb_typeof(v_was) = 'array' and v_val <@ v_was;
        continue when v_key = 'revoked_at' and jsonb_typeof(v_was) = 'null' and jsonb_typeof(v_val) = 'string';
        continue when v_key = 'expires_at' and jsonb_typeof(v_val) = 'string'
          and (jsonb_typeof(v_was) = 'null' or (v_val #>> '{}')::timestamptz <= (v_was #>> '{}')::timestamptz);
        continue when v_key = 'status' and v_val = '"declined"'::jsonb;
        continue when tg_table_name = 'messages' and v_new -> 'pinned' = 'false'::jsonb
          and v_key in ('pinned', 'pinned_at', 'pinned_by');
        v_withdrawal := false;
        exit;
      end loop;
      if v_withdrawal then
        return new;
      end if;
    end if;
    raise exception 'Your account is suspended: you can read, but not post, apply, create or report.' using errcode = '42501';
  end if;
  if tg_table_name = 'job_applications' then
    -- Nested, not `and`: plpgsql plans a whole expression, and the other tables have no job_id.
    if exists (select 1 from public.jobs j where j.id = new.job_id and j.hidden_at is not null) then
      raise exception 'This job is not taking applications.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

-- The hub.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.hub_posts FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.hub_incident_updates FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- Messages: reactions (toggle_message_reaction) and pins are UPDATEs.
DROP TRIGGER moderation_write_guard ON public.messages;
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();

-- Crew invitations, and answering one.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.project_crew FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- Channels and who is in them.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.channels FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.channel_members FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- Asking another project's owner for a credit.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.credit_requests FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- Links that go out of the project.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.review_links FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT ON public.signing_requests FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- The production tools' records.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.production_records FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.production_record_departments FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- Mood boards and their share links.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.mood_boards FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.mood_board_items FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.mood_board_pins FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.mood_board_shares FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
-- Casting.
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_candidates FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_notes FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_auditions FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_history FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_audition_days FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_audition_slots FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_candidate_photos FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_candidate_tapes FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_tape_requests FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.casting_tape_submissions FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
CREATE TRIGGER moderation_write_guard BEFORE INSERT OR UPDATE ON public.character_castings FOR EACH ROW EXECUTE FUNCTION internal.moderation_write_guard();
