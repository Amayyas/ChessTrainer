# ChessTrainer security rules

Read by the security-guidance plugin when it reviews a diff. These are the
project's own rules, on top of the usual web vulnerabilities.

## Trust boundary

- The client is not trusted. The Supabase URL, the publishable key and every
  other `VITE_*` variable ship in the bundle and are public by design: do not
  report them as leaked secrets. Do report a real secret given a `VITE_` name.
- `SUPABASE_SECRET_KEYS`, `OPENAI_API_KEY` and the legacy
  `SUPABASE_SERVICE_ROLE_KEY`, which works until it is disabled, belong in
  `supabase/functions/` only, read from the environment. Report any of them
  anywhere in `src/`, and any secret written as a literal.
- Scores reach `public.scores` only through `submit_hunt_score`, which checks
  them on the server. Report a direct insert grant or policy on that table, and
  any check that moves from the function to the client.

## Migrations (`supabase/migrations/`)

- RLS filters rows, not columns. A column a player must not write needs a column
  grant, and that grant only holds once the table-level privileges of `anon` and
  `authenticated` have been revoked.
- A new table in `public` needs row-level security enabled and its privileges
  stated explicitly.
- A `SECURITY DEFINER` function takes the caller from `auth.uid()`, never from
  an argument, and sets `search_path`.
- A new function revokes `EXECUTE` from `public` by name, and from `anon` and
  `authenticated` where they must not call it, before granting it to the roles
  that need it. Revoking `public` alone leaves grants made by name in place.
- Functions that take a `p_user` argument are for `service_role` alone. Report
  one that `anon` or `authenticated` can execute.

## Edge Functions (`supabase/functions/`)

- The service role bypasses RLS, so the function is the only check. The player
  comes from the verified token (`auth.getUser`), never from the body, the query
  or a header the client chooses.
- Photo moderation fails closed: when the analysis is unavailable, nothing is
  stored.

## Browser

- The Content-Security-Policy in `netlify.toml` is enforced. Report a change
  that loosens it, such as `unsafe-inline`, `unsafe-eval` or a wildcard source.
- A redirect or return address taken from the URL must stay on this site.
