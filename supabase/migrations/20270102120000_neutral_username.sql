-- ChessTrainer — an account created without a username gets the neutral one.
--
-- Google sends no username. The neutral name below was kept for a username too
-- short to use; it now serves whenever none is sent, and the profile page
-- suggests choosing another. Existing usernames do not change.
--
-- The rest of the function is as in 20261028120000.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested text := normalize(coalesce(new.raw_user_meta_data ->> 'username', ''), nfc);
  candidate text := left(
    regexp_replace(requested, '[^' || public.username_charset() || ']', '', 'g'),
    24
  );
  avatar    text := coalesce(new.raw_user_meta_data ->> 'avatar_piece', 'n');
  attempts  integer := 0;
begin
  -- isPlaceholderUsername() in src/lib/username.ts recognises this name.
  if char_length(candidate) < 3 then
    candidate := 'joueur' || left(replace(new.id::text, '-', ''), 6);
  end if;

  -- Metadata comes from the client and could hold anything; an unexpected value
  -- would violate the check constraint and abort the whole signup.
  if avatar not in ('k', 'q', 'r', 'b', 'n', 'p') then
    avatar := 'n';
  end if;

  -- Retry on collision rather than check-then-insert: two signups racing on the
  -- same name would both pass a prior existence check and one would fail,
  -- taking that signup down with it. The form checks first, so this is the
  -- fallback for that race, not the usual path.
  loop
    begin
      insert into public.profiles (id, username, avatar_piece)
      values (new.id, candidate, avatar);
      return new;
    exception
      when unique_violation then
        attempts := attempts + 1;
        if attempts > 5 then
          raise exception 'could not allocate a username for %', new.id;
        end if;
        candidate := left(candidate, 16) || left(replace(gen_random_uuid()::text, '-', ''), 8);
    end;
  end loop;
end;
$$;
