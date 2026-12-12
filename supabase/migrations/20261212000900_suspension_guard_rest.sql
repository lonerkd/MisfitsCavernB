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
-- One change to the guard itself: a row that another write changes on the
-- person's behalf is not their write. When a suspended person deletes their own
-- script, the foreign key on a branch sets `branch_of` to null; that UPDATE runs
-- inside the foreign key's trigger (pg_trigger_depth() > 1) and used to be
-- refused, which refused the delete. Deleting one's own work stays allowed, as
-- slice 3 promised. Only nested UPDATEs pass: a nested INSERT is still refused.
--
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
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  -- A foreign key setting a column to null, or another trigger, changed this row: not the person's own write.
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
    return new;
  end if;
  if internal.is_suspended() then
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
