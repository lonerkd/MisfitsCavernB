-- The offline write queue sends a queued edit with `updated_at=lte.<when it was made>` so a row changed online since is
-- kept and the offline change is refused with a notice (lib/offline/write-queue.ts). That guard only sees a change when
-- the row's updated_at moves. Nine tables had the column and nothing that sets it on update, so any writer that did not
-- set it by hand (campaigns, project beats, script characters, the title page and others) left the guard blind.
-- The trigger function is the existing internal.ad_touch_updated_at() (security invoker, sets NEW.updated_at := now());
-- no new function, no grant and no policy change. lib/studio/updated-at-triggers.test.ts keeps every public table that
-- has the column covered, or named as not needing it.
DROP TRIGGER IF EXISTS campaigns_touch_updated_at ON public.campaigns;
CREATE TRIGGER campaigns_touch_updated_at BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS character_cards_touch_updated_at ON public.character_cards;
CREATE TRIGGER character_cards_touch_updated_at BEFORE UPDATE ON public.character_cards
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS jobs_touch_updated_at ON public.jobs;
CREATE TRIGGER jobs_touch_updated_at BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS portfolio_projects_touch_updated_at ON public.portfolio_projects;
CREATE TRIGGER portfolio_projects_touch_updated_at BEFORE UPDATE ON public.portfolio_projects
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS project_beats_touch_updated_at ON public.project_beats;
CREATE TRIGGER project_beats_touch_updated_at BEFORE UPDATE ON public.project_beats
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS script_characters_touch_updated_at ON public.script_characters;
CREATE TRIGGER script_characters_touch_updated_at BEFORE UPDATE ON public.script_characters
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS script_metadata_touch_updated_at ON public.script_metadata;
CREATE TRIGGER script_metadata_touch_updated_at BEFORE UPDATE ON public.script_metadata
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS story_interviews_touch_updated_at ON public.story_interviews;
CREATE TRIGGER story_interviews_touch_updated_at BEFORE UPDATE ON public.story_interviews
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();

DROP TRIGGER IF EXISTS worlds_touch_updated_at ON public.worlds;
CREATE TRIGGER worlds_touch_updated_at BEFORE UPDATE ON public.worlds
  FOR EACH ROW EXECUTE FUNCTION internal.ad_touch_updated_at();
