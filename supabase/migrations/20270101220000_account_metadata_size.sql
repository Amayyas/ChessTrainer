-- ChessTrainer — the account metadata has a size limit on the server.
--
-- auth.users.raw_user_meta_data holds the username and the avatar chosen at
-- sign-up, or the name and picture Google sends: a few hundred bytes. Like a
-- progression row (20261221120000), it is a document the client supplies, so
-- the database bounds it. 16 KiB leaves it ample room.
--
-- A trigger and not a check constraint, because the table belongs to Supabase's
-- auth server. A sign-up past the limit is refused. A later write past it keeps
-- what was stored instead of failing: signing in with Google writes this column
-- too, and an error there would keep the player out of their account.

create function public.bound_user_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.raw_user_meta_data := old.raw_user_meta_data;
    return new;
  end if;
  raise exception 'the account metadata is too large' using errcode = 'check_violation';
end;
$$;

-- Postgres checks this privilege when the trigger is created, not when it fires.
revoke execute on function public.bound_user_metadata()
  from public, anon, authenticated;

create trigger user_metadata_size_bounded
  before insert or update of raw_user_meta_data on auth.users
  for each row
  when (pg_column_size(new.raw_user_meta_data) > 16 * 1024)
  execute function public.bound_user_metadata();
