-- Snippet expansion (wishlist 4.7): a stash item can carry a short trigger word. Typing `;` and the word in the editor,
-- then Tab, puts the snippet in its place. The trigger is per script (two snippets of one script never share one); the
-- stash is already shared with everyone who can open the script, and so are its triggers.
--
-- Until now a stash item was written once and never changed (insert and delete only). Naming a trigger is the one change
-- allowed: an UPDATE policy with the same reach as the others, and the update right narrowed to that column, so the
-- snippet's words, its script and its author stay as they were written.

alter table public.script_stash
  add column trigger text constraint script_stash_trigger_format check (trigger ~ '^[a-z0-9][a-z0-9_-]{0,23}$');

create unique index script_stash_trigger_uniq on public.script_stash using btree (script_id, trigger) where trigger is not null;

create policy "script_stash update" on public.script_stash for update to authenticated
  using (internal.can_access_script(script_id)) with check (internal.can_access_script(script_id));

revoke update on public.script_stash from anon, authenticated;
grant update (trigger) on public.script_stash to authenticated;
