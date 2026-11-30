-- Owner decision (BACKLOG 3.52): once a project has had a finishing path, only the owner sets it up again, even when every step
-- has been removed. The steps themselves cannot say that once they are gone, so the first set-up is recorded.

CREATE TABLE public.post_paths (
  project_id uuid NOT NULL,
  set_up_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT post_paths_pkey PRIMARY KEY (project_id),
  CONSTRAINT post_paths_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE
);
ALTER TABLE public.post_paths ENABLE ROW LEVEL SECURITY;
-- Read by whoever can open the project; written only by the trigger below.
CREATE POLICY "post_paths read" ON public.post_paths FOR SELECT TO authenticated USING (internal.can_access_project(project_id));
REVOKE ALL ON public.post_paths FROM anon, authenticated;
GRANT SELECT ON public.post_paths TO authenticated;

INSERT INTO public.post_paths (project_id) SELECT DISTINCT project_id FROM public.post_items WHERE step_key IS NOT NULL;

CREATE OR REPLACE FUNCTION internal.post_items_step_adds()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Definer: a trigger that runs as the person cannot reach schema internal, and nobody may write post_paths themselves.
  -- No JWT (maintenance) is not someone adding a step.
  if (select auth.uid()) is not null and exists (
    select 1 from added a
      join public.post_paths p on p.project_id = a.project_id
     where a.step_key is not null and not internal.is_project_creator(a.project_id)
  ) then
    raise exception 'Only the project owner can add steps to a path that is already set up' using errcode = '42501';
  end if;
  insert into public.post_paths (project_id)
    select distinct project_id from added where step_key is not null
    on conflict (project_id) do nothing;
  return null;
end;
$function$;
REVOKE ALL ON FUNCTION internal.post_items_step_adds() FROM PUBLIC, anon, authenticated;
