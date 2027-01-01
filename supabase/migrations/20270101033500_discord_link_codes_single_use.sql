-- Discord link codes are single-use, and a displaced Cavern account is told when a Discord account moves to someone
-- else (deep review #1911: the signed code in lib/discord/link-code.ts was valid for 15 minutes and could be used
-- again and again, and discord_link_account moved a Discord account without telling the account it left).
--
-- 1. The codes already spent, by the random id carried in the signed code. The primary key is the lock: a second use
--    of the same code fails, inside the same transaction as the link, so a code works once even under two requests.
CREATE TABLE public.discord_link_codes (
  code_id text NOT NULL,
  user_id uuid NOT NULL,
  used_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT discord_link_codes_pkey PRIMARY KEY (code_id),
  CONSTRAINT discord_link_codes_code_id_check CHECK (code_id ~ '^[A-Za-z0-9_-]{16}$'),
  CONSTRAINT discord_link_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);
CREATE INDEX discord_link_codes_user_id_idx ON public.discord_link_codes USING btree (user_id);
ALTER TABLE public.discord_link_codes ENABLE ROW LEVEL SECURITY;
-- No API access: only the server's linking function reads or writes it (service_role bypasses RLS).
CREATE POLICY "agent scope" ON public.discord_link_codes AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);
REVOKE ALL ON public.discord_link_codes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.discord_link_codes TO service_role;

-- 2. discord_link_account now tells the Cavern account a Discord account leaves when it moves. Same signature and
--    grants (CREATE OR REPLACE keeps them); the notification is written under the function's definer rights.
CREATE OR REPLACE FUNCTION public.discord_link_account(p_user uuid, p_discord_user text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_displaced uuid;
begin
  if p_discord_user is null or p_discord_user !~ '^[0-9]{5,25}$' then
    raise exception 'Not a Discord account id' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'No such account' using errcode = 'P0002';
  end if;
  select user_id into v_displaced from public.discord_links where discord_user_id = p_discord_user and user_id <> p_user;
  delete from public.discord_links where discord_user_id = p_discord_user and user_id <> p_user;
  insert into public.discord_links (user_id, discord_user_id, linked_at)
  values (p_user, p_discord_user, now())
  on conflict (user_id) do update set discord_user_id = excluded.discord_user_id, linked_at = excluded.linked_at;
  if v_displaced is not null then
    insert into public.notifications (user_id, type, title, body, link)
    values (v_displaced, 'discord', 'Your Discord account was linked to another Cavern account',
      'A Discord account linked to your Cavern account was just linked to a different account. If that was not you, check Settings > Discord.',
      '/settings/discord');
  end if;
end;
$function$;

-- 3. The /link path spends a code: the code id is recorded once and the link happens in the same transaction.
CREATE OR REPLACE FUNCTION public.discord_link_account_once(p_user uuid, p_discord_user text, p_code_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_code_id is null or p_code_id !~ '^[A-Za-z0-9_-]{16}$' then
    raise exception 'Not a link code' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'No such account' using errcode = 'P0002';
  end if;
  insert into public.discord_link_codes (code_id, user_id) values (p_code_id, p_user)
  on conflict (code_id) do nothing;
  if not found then
    raise exception 'That link code has already been used' using errcode = '23505';
  end if;
  -- Codes live 15 minutes; a day of spent ids is plenty to catch a replay, so old ones are pruned as new ones arrive.
  delete from public.discord_link_codes where used_at < now() - interval '1 day';
  perform public.discord_link_account(p_user, p_discord_user);
end;
$function$;
REVOKE ALL ON FUNCTION public.discord_link_account_once(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discord_link_account_once(uuid, text, text) TO service_role;
