-- The department map joins the catalogue change feed (3.53, from 3.38): an admin's edit to which departments write which production
-- record (public.production_record_departments) now leaves an audit row, like crafts, formats, channel presets and path rules.
-- The map's key is two columns (kind, department), so the trigger function accepts a comma-separated key list and names the row
-- "kind/department"; a single column behaves exactly as before.

CREATE OR REPLACE FUNCTION internal.log_catalogue_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  row_new jsonb := case when TG_OP = 'DELETE' then null else to_jsonb(NEW) end;
  row_old jsonb := case when TG_OP = 'INSERT' then null else to_jsonb(OLD) end;
  key_cols text[] := string_to_array(TG_ARGV[0], ',');
  key_val text;
  changed text[];
begin
  if me is null then
    return coalesce(NEW, OLD);
  end if;
  if TG_OP = 'UPDATE' then
    select coalesce(array_agg(k order by k), '{}') into changed
      from jsonb_object_keys(row_new) k
      where k not in ('updated_at', 'updated_by') and row_new -> k is distinct from row_old -> k;
    if coalesce(array_length(changed, 1), 0) = 0 then
      return NEW;
    end if;
  end if;
  select string_agg(coalesce(row_new ->> c, row_old ->> c), '/' order by o) into key_val from unnest(key_cols) with ordinality as t(c, o);
  insert into public.audit_logs (user_id, action, resource_type, resource_id, details)
    values (me, 'catalogue_change', TG_TABLE_NAME, key_val,
            jsonb_build_object('op', lower(TG_OP), 'changed', to_jsonb(changed)));
  return coalesce(NEW, OLD);
end;
$function$;

REVOKE ALL ON FUNCTION internal.log_catalogue_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER production_record_departments_catalogue_feed AFTER INSERT OR UPDATE OR DELETE ON public.production_record_departments
  FOR EACH ROW EXECUTE FUNCTION internal.log_catalogue_change('kind,department');
