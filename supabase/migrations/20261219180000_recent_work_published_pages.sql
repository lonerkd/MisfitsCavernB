-- get_recent_work, the signed-out landing's "New work" lines, listed every
-- piece marked public, so a piece on a portfolio page its owner had not
-- published reached the public front page while /portfolios and the person's
-- page said nothing was published (found on the live walk, 2026-12-19). Now a
-- piece is listed only when its owner's portfolio page is public too, the same
-- rule list_public_portfolios keeps.
--
-- Same signature, security and grants as 20261207000100_hide_reported_pieces_and_media.sql.

CREATE OR REPLACE FUNCTION public.get_recent_work(p_limit integer DEFAULT 3)
 RETURNS TABLE(title text, year integer, category text, role text, accent_color text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select w.title, w.year, w.category, w.role, w.accent_color
    from public.portfolio_projects w
    join public.profiles u on u.id = w.user_id
   where w.visibility = 'public' and w.hidden_at is null
     and u.portfolio_page = 'public' and not u.is_sample
     and not exists (select 1 from public.projects p where p.id = w.source_project_id and p.is_sample)
   order by w.created_at desc
   limit least(greatest(coalesce(p_limit, 3), 1), 24);
$function$;
