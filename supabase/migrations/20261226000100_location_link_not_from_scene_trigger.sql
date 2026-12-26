-- A scene's own trigger makes the place a heading names when no record has it (a record renamed on the Locations screen leaves the
-- headings on the old name). That insert fired the "a record made for a name scenes already use picks them up" trigger, which then
-- updated scenes of the very statement being upserted: "ON CONFLICT DO UPDATE command cannot affect row a second time".
-- That pick-up is for a place made directly (the Locations screen, an import); when the record was made by a scene's trigger, the scene
-- is linked by that trigger already, so the pick-up runs only outside any trigger.
DROP TRIGGER IF EXISTS project_locations_link_scenes ON public.project_locations;
CREATE TRIGGER project_locations_link_scenes AFTER INSERT ON public.project_locations
  FOR EACH ROW WHEN (pg_trigger_depth() < 1)
  EXECUTE FUNCTION internal.project_locations_link_scenes();
