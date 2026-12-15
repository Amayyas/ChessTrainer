-- ChessTrainer — the leaderboard keeps one row per player on the server.
--
-- The client used to read the 200 highest score rows and keep each player's
-- best among them. That limit counted rows, not players: one player holding
-- the top 200 rows, which submit_hunt_score's rate limit allows within a few
-- hours, or a strong regular who simply plays a lot, pushed everyone else off
-- the table. Here each player's best row is chosen first, over every row that
-- matches the filter, and only then is the table cut to its length.

create or replace function public.leaderboard(
  p_piece text default null,
  p_since timestamptz default null,
  p_limit integer default 10
)
returns table (
  id bigint,
  user_id uuid,
  piece text,
  score integer,
  captures integer,
  played_at timestamptz,
  username text,
  avatar_piece text,
  photo_path text
)
language sql
stable
-- Invoker, deliberately: it reads only what the caller may already read
-- through the scores and profiles policies, so it widens nothing.
security invoker
set search_path = public
as $$
  select b.id, b.user_id, b.piece, b.score, b.captures, b.played_at,
         p.username, p.avatar_piece, p.photo_path
  from (
    select distinct on (s.user_id) s.*
    from public.scores s
    where (p_piece is null or s.piece = p_piece)
      and (p_since is null or s.played_at >= p_since)
    -- Each player's best: the higher score, then more captures, then the
    -- earlier round, the same order the table is ranked in below.
    order by s.user_id, s.score desc, s.captures desc, s.played_at asc
  ) b
  join public.profiles p on p.id = b.user_id
  order by b.score desc, b.captures desc, b.played_at asc
  -- Clamped, so a caller cannot ask for the whole table in one request.
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
$$;

-- Postgres grants EXECUTE to PUBLIC on every new function; name the roles
-- that should have it instead. The leaderboard is open to guests.
revoke execute on function public.leaderboard(text, timestamptz, integer) from public;
grant execute on function public.leaderboard(text, timestamptz, integer) to anon, authenticated;

-- Each player's best for a piece is then an index walk rather than a sort.
create index if not exists scores_piece_user_score_idx
  on public.scores (piece, user_id, score desc, captures desc);
