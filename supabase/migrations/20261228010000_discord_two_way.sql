-- Two-way Discord (BACKLOG 3.77 / 4.2, owner 2026-12-26: "all three in
-- unison"). Until now a Lounge channel only sent its messages out to Discord
-- through a webhook. This lets messages come back: from a slash command
-- (/post, /meet) answered by the site, and from the always-on bot that copies
-- a linked Discord channel's messages into the Lounge.
--
-- Three pieces:
--   1. discord_integrations learns which Discord channel its webhook posts
--      into. Only the server writes it (from Discord's own answer about the
--      webhook), so a channel manager cannot claim another Discord channel.
--   2. discord_links: which Discord account is which Cavern account. Written
--      only by the server, after the person proves both (signed in here and
--      a link code made for their Discord account), or from a Discord sign-in.
--   3. discord_resolve / discord_post: service_role only. They find the
--      person and the channel, then post as that person under the same rules
--      a post from the Lounge itself meets (suspension, can_post_channel).

-- ── 1. The Discord channel a webhook posts into ──────────────────────────
ALTER TABLE public.discord_integrations
  ADD COLUMN discord_channel_id text,
  ADD COLUMN discord_guild_id text,
  ADD CONSTRAINT discord_integrations_discord_channel_id_check CHECK (discord_channel_id IS NULL OR discord_channel_id ~ '^[0-9]{5,25}$'),
  ADD CONSTRAINT discord_integrations_discord_guild_id_check CHECK (discord_guild_id IS NULL OR discord_guild_id ~ '^[0-9]{5,25}$');

CREATE INDEX discord_integrations_discord_channel_id_idx ON public.discord_integrations USING btree (discord_channel_id) WHERE discord_channel_id IS NOT NULL;

-- A signed-in writer (the manage-channel dialog) never sets the Discord ids:
-- an unchanged webhook keeps them, a new webhook clears them until the server
-- asks Discord again.
CREATE OR REPLACE FUNCTION internal.discord_integrations_ids_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.webhook_url = old.webhook_url then
    new.discord_channel_id := old.discord_channel_id;
    new.discord_guild_id := old.discord_guild_id;
  else
    new.discord_channel_id := null;
    new.discord_guild_id := null;
  end if;
  return new;
end;
$function$;
REVOKE ALL ON FUNCTION internal.discord_integrations_ids_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER discord_integrations_ids_guard BEFORE INSERT OR UPDATE ON public.discord_integrations
  FOR EACH ROW EXECUTE FUNCTION internal.discord_integrations_ids_guard();

-- ── 2. Which Discord account is which Cavern account ─────────────────────
CREATE TABLE public.discord_links (
  user_id uuid NOT NULL,
  discord_user_id text NOT NULL,
  linked_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT discord_links_pkey PRIMARY KEY (user_id),
  CONSTRAINT discord_links_discord_user_id_key UNIQUE (discord_user_id),
  CONSTRAINT discord_links_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  CONSTRAINT discord_links_discord_user_id_check CHECK (discord_user_id ~ '^[0-9]{5,25}$')
);
ALTER TABLE public.discord_links ENABLE ROW LEVEL SECURITY;

-- A person sees and removes only their own link; nobody writes one through the API.
CREATE POLICY "discord link read by its owner" ON public.discord_links FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "discord link removed by its owner" ON public.discord_links FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "agent scope" ON public.discord_links AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT internal.current_agent()) IS NULL) WITH CHECK ((SELECT internal.current_agent()) IS NULL);

REVOKE ALL ON public.discord_links FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.discord_links TO authenticated;
GRANT ALL ON public.discord_links TO service_role;

-- People who already signed in with Discord are linked from that sign-in
-- (auth.identities is written only by Supabase Auth). The newest sign-in wins
-- a Discord account that two Cavern accounts share.
INSERT INTO public.discord_links (user_id, discord_user_id, linked_at)
SELECT DISTINCT ON (i.provider_id) i.user_id, i.provider_id, coalesce(i.last_sign_in_at, i.created_at, now())
  FROM auth.identities i
  JOIN public.profiles p ON p.id = i.user_id
 WHERE i.provider = 'discord' AND i.provider_id ~ '^[0-9]{5,25}$'
 ORDER BY i.provider_id, i.last_sign_in_at DESC NULLS LAST
ON CONFLICT DO NOTHING;

-- Link (or move) a Discord account to a Cavern account. Called by the server
-- only after checking both sides. service_role only.
CREATE OR REPLACE FUNCTION public.discord_link_account(p_user uuid, p_discord_user text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_discord_user is null or p_discord_user !~ '^[0-9]{5,25}$' then
    raise exception 'Not a Discord account id' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'No such account' using errcode = 'P0002';
  end if;
  delete from public.discord_links where discord_user_id = p_discord_user and user_id <> p_user;
  insert into public.discord_links (user_id, discord_user_id, linked_at)
  values (p_user, p_discord_user, now())
  on conflict (user_id) do update set discord_user_id = excluded.discord_user_id, linked_at = excluded.linked_at;
end;
$function$;
REVOKE ALL ON FUNCTION public.discord_link_account(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discord_link_account(uuid, text) TO service_role;

-- ── 3. Posting into the Lounge from Discord ──────────────────────────────
-- Who is this Discord person here, and which Lounge channel is this Discord
-- channel? Runs the channel rules as that person (auth.uid() reads the
-- transaction-local claims), so it answers exactly what the Lounge would.
CREATE OR REPLACE FUNCTION internal.discord_resolve(p_discord_user text, p_discord_channel text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid;
  v_channel uuid;
  v_name text;
  v_count int;
begin
  select l.user_id into v_user from public.discord_links l where l.discord_user_id = p_discord_user;
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'not-linked');
  end if;
  select count(*) into v_count from public.discord_integrations d where d.discord_channel_id = p_discord_channel;
  if v_count = 0 then
    return jsonb_build_object('ok', false, 'reason', 'no-channel');
  elsif v_count > 1 then
    return jsonb_build_object('ok', false, 'reason', 'ambiguous');
  end if;
  select d.channel_id, c.name into v_channel, v_name
    from public.discord_integrations d join public.channels c on c.id = d.channel_id
   where d.discord_channel_id = p_discord_channel;
  if exists (select 1 from public.profiles p where p.id = v_user and p.suspended_at is not null) then
    return jsonb_build_object('ok', false, 'reason', 'suspended');
  end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  if not coalesce(public.can_post_channel(v_channel), false) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden', 'channel_name', v_name);
  end if;
  return jsonb_build_object('ok', true, 'user_id', v_user, 'channel_id', v_channel, 'channel_name', v_name);
end;
$function$;
REVOKE ALL ON FUNCTION internal.discord_resolve(text, text) FROM PUBLIC, anon, authenticated;

-- What /meet checks before it makes a Meet link. service_role only.
CREATE OR REPLACE FUNCTION public.discord_resolve(p_discord_user text, p_discord_channel text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select internal.discord_resolve(p_discord_user, p_discord_channel);
$function$;
REVOKE ALL ON FUNCTION public.discord_resolve(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discord_resolve(text, text) TO service_role;

-- Post a message into the linked Lounge channel as the linked person.
-- service_role only. The message is written as that person, so the insert
-- and moderation triggers judge it as theirs.
CREATE OR REPLACE FUNCTION public.discord_post(p_discord_user text, p_discord_channel text, p_content text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_who jsonb;
  v_text text := btrim(coalesce(p_content, ''));
  v_id uuid;
begin
  if v_text = '' then
    return jsonb_build_object('ok', false, 'reason', 'empty');
  end if;
  v_who := internal.discord_resolve(p_discord_user, p_discord_channel);
  if not (v_who ->> 'ok')::boolean then
    return v_who;
  end if;
  insert into public.messages (sender_id, content, channel_uuid, reactions)
  values ((v_who ->> 'user_id')::uuid, left(v_text, 2000), (v_who ->> 'channel_id')::uuid, '{}'::jsonb)
  returning id into v_id;
  return v_who || jsonb_build_object('message_id', v_id);
end;
$function$;
REVOKE ALL ON FUNCTION public.discord_post(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discord_post(text, text, text) TO service_role;

-- ── 4. Removing a webhook ─────────────────────────────────────────────────
-- A DELETE has to see the row it removes, and no client can see this table
-- (the URL is a secret), so the manage-channel dialog's Disconnect, and the
-- delete before replacing a webhook, removed nothing. This removes it for
-- whoever manages the channel. Agents never do.
CREATE OR REPLACE FUNCTION public.remove_discord_webhook(cid uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if (select internal.current_agent()) is not null or not coalesce(public.can_manage_channel(cid), false) then
    raise exception 'Only someone who manages the channel can do that' using errcode = '42501';
  end if;
  delete from public.discord_integrations where channel_id = cid;
  return found;
end;
$function$;
REVOKE ALL ON FUNCTION public.remove_discord_webhook(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_discord_webhook(uuid) TO authenticated, service_role;
