-- One shoot day's meal plan at a time (BACKLOG 3.64). Meal plans live in projects.settings->'catering'; the app wrote
-- the whole object, so two devices could overwrite each other. This sets or removes one day, and only if the day still
-- holds what the caller saw. Invoker: the "Creators update projects" policy decides who, as for any settings change.
CREATE OR REPLACE FUNCTION public.set_meal_plan(p_project_id uuid, p_day text, p_plan jsonb, p_was jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_settings jsonb;
  v_plans jsonb;
  v_now jsonb;
BEGIN
  IF p_day IS NULL OR p_day !~ '^[0-9]{1,4}$' OR (p_plan IS NOT NULL AND jsonb_typeof(p_plan) <> 'object') THEN
    RAISE EXCEPTION 'A meal plan is an object for a numbered day' USING errcode = '22023';
  END IF;
  -- The row lock makes a second writer wait, then read what the first one left.
  SELECT COALESCE(settings, '{}'::jsonb) INTO v_settings
    FROM public.projects
   WHERE id = p_project_id AND creator_id = (SELECT auth.uid())
     FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the project owner can change this' USING errcode = '42501';
  END IF;
  v_plans := CASE WHEN jsonb_typeof(v_settings->'catering') = 'object' THEN v_settings->'catering' ELSE '{}'::jsonb END;
  v_now := v_plans->p_day;
  IF v_now IS NOT DISTINCT FROM p_plan THEN
    RETURN jsonb_build_object('status', 'unchanged', 'plan', v_now);
  END IF;
  IF v_now IS DISTINCT FROM p_was THEN
    RETURN jsonb_build_object('status', 'conflict', 'plan', v_now);
  END IF;
  v_plans := CASE WHEN p_plan IS NULL THEN v_plans - p_day ELSE v_plans || jsonb_build_object(p_day, p_plan) END;
  UPDATE public.projects SET settings = v_settings || jsonb_build_object('catering', v_plans) WHERE id = p_project_id;
  RETURN jsonb_build_object('status', 'saved', 'plan', p_plan);
END;
$function$;

REVOKE ALL ON FUNCTION public.set_meal_plan(uuid, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_meal_plan(uuid, text, jsonb, jsonb) TO authenticated;
