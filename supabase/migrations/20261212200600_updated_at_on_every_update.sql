-- Every table with an updated_at that a signed-in person can update now bumps it on every update (BACKLOG 3.65, the offline queue's point 3).
--
-- The offline queue (lib/offline/write-queue.ts) sends a queued edit or delete with updated_at=lte.<when it was made>, so a row changed online
-- in the meantime is kept and the offline change refused. That only works when updated_at moves on every change. These thirteen tables had
-- the column but no trigger: some writes set it from the device clock, most left it at the insert time, so a newer online change to a beat, a
-- campaign, a job, a portfolio piece or a character card was invisible to the guard and an older offline edit overwrote it.
-- Each gets the same BEFORE UPDATE trigger the rest of the schema uses (public.update_updated_at(), invoker, sets now()); a write that also
-- sends updated_at gets the server's time instead of the device's, which is what the guard compares against.
-- Test: tests/integration/updated-at-triggers.test.ts (a catalog check that no updatable table is left out, and an update that moves it).

CREATE TRIGGER campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER character_cards_updated_at BEFORE UPDATE ON public.character_cards FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER discord_integrations_updated_at BEFORE UPDATE ON public.discord_integrations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER jobs_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER portfolio_projects_updated_at BEFORE UPDATE ON public.portfolio_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER project_beats_updated_at BEFORE UPDATE ON public.project_beats FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER reading_memory_updated_at BEFORE UPDATE ON public.reading_memory FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER script_characters_updated_at BEFORE UPDATE ON public.script_characters FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER script_metadata_updated_at BEFORE UPDATE ON public.script_metadata FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER spotify_connections_updated_at BEFORE UPDATE ON public.spotify_connections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER story_interviews_updated_at BEFORE UPDATE ON public.story_interviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER worlds_updated_at BEFORE UPDATE ON public.worlds FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER writing_days_updated_at BEFORE UPDATE ON public.writing_days FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
