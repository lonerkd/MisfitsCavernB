-- The catalogue change feed (3.58 A4): every edit to a catalogue an admin keeps (crafts, formats, channel presets,
-- path rules) leaves an audit row saying who changed what and when, so the screens where the catalogues live can list
-- a feed. Admins write these tables straight from their screens (no RPC), so a trigger is the one place that sees all of
-- it. The row is written as the signed-in person; a change with no signed-in person (a migration, the service role) is not
-- logged. The function is in `internal`, not callable through the API, and only a trigger runs it.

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
  key_col text := TG_ARGV[0];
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
  insert into public.audit_logs (user_id, action, resource_type, resource_id, details)
    values (me, 'catalogue_change', TG_TABLE_NAME, coalesce(row_new ->> key_col, row_old ->> key_col),
            jsonb_build_object('op', lower(TG_OP), 'changed', to_jsonb(changed)));
  return coalesce(NEW, OLD);
end;
$function$;

REVOKE ALL ON FUNCTION internal.log_catalogue_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER crafts_catalogue_feed AFTER INSERT OR UPDATE OR DELETE ON public.crafts
  FOR EACH ROW EXECUTE FUNCTION internal.log_catalogue_change('name');
CREATE TRIGGER project_formats_catalogue_feed AFTER INSERT OR UPDATE OR DELETE ON public.project_formats
  FOR EACH ROW EXECUTE FUNCTION internal.log_catalogue_change('name');
CREATE TRIGGER channel_presets_catalogue_feed AFTER INSERT OR UPDATE OR DELETE ON public.channel_presets
  FOR EACH ROW EXECUTE FUNCTION internal.log_catalogue_change('key');
CREATE TRIGGER path_rules_catalogue_feed AFTER INSERT OR UPDATE OR DELETE ON public.path_rules
  FOR EACH ROW EXECUTE FUNCTION internal.log_catalogue_change('key');
