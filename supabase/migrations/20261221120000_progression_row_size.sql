-- ChessTrainer — a progression row has a size limit on the server.
--
-- The row is written whole by its owner's client, and row-level security only
-- checks whose row it is. The client caps every list it keeps (SEEN_CAP,
-- MISTAKES_CAP, HISTORY_LIMIT, ACTIVITY_LIMIT, RUSH_RANKING_SIZE,
-- SCOREBOARD_SIZE), but the anon key is public, and the server stored whatever
-- arrived: a script could write megabytes per account, and a few dozen
-- throwaway accounts would fill the free-tier database, which puts the whole
-- project read-only.
--
-- The limit is on the sum of the stored documents, as pg_column_size measures
-- them before compression. The largest row an honest client can hold — every
-- one of those lists at its cap, every string as long as the read guard in
-- src/features/progression/sync.ts lets through — measured 86,278 bytes on
-- 2026-12-21, most of it the solved-puzzle ids. 256 KiB leaves three times
-- that, so a cap can grow before this needs to; largestHonestSnapshot() in
-- supabase/tests/rls.test.ts builds that row from the constants and fails the
-- policy tests the day it no longer fits. Every column summed is NOT NULL, so
-- the sum is never null, which a check would let through.
--
-- not valid: the check holds for every insert and update from now on, but
-- rows already stored are not scanned. None written by the current client can
-- be over the limit; a row left by an older client or by a script would fail
-- the migration and hold up the release behind it. Such a row cannot be
-- written again unless the write brings it under the limit, which the current
-- client's capped upsert does. To find any and then validate: select user_id
-- from progression where not (<the check below>); then alter table
-- public.progression validate constraint progression_size_bounded.

alter table public.progression
  add constraint progression_size_bounded check (
    pg_column_size(stats)
      + pg_column_size(unlocked_badges)
      + pg_column_size(hunt_scores)
      + pg_column_size(puzzle_progress)
      + pg_column_size(accuracy_history)
      + pg_column_size(daily_counters)
      + pg_column_size(activity_feed)
      <= 256 * 1024
  ) not valid;
