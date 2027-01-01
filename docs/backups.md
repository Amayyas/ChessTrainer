# Backing up the database

Supabase's free plan [makes no backup](https://supabase.com/kb/faqs/platform/free-plan-backups).
Without a copy of our own, one wrong `delete` takes every account with it.

## Make one

```bash
npm run db:backup
```

It needs Docker running and the database password, which it asks for: Supabase
dashboard, **Project Settings → Database**. Resetting that password there breaks
nothing on the site, which never uses it.

The address comes from `supabase/.temp/pooler-url`, written by `supabase link`.
On a machine that is not linked, set `SUPABASE_DB_URL` to the **session pooler**
address shown by the dashboard's **Connect** button, without its password.

The copy is restored into a throwaway Postgres before it is kept, and kept only
if every table comes back with as many rows as production has. It lands in
`~/ChessTrainer-backups`, or `BACKUP_DIR`.

**Once a week, and before every migration.** The privacy page tells players a copy
is kept 30 days at most, so each run first deletes those that would pass that
age within the week. Nothing else deletes them: stop running it, and delete them
by hand.

## What is in it

| Carried                                                    | Not carried                                                                                        |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Every table in `public`                                    | Profile photos: the files live in Storage, outside the database                                    |
| Accounts: addresses, password hashes, linked Google logins | Open sessions: players sign in again                                                               |
|                                                            | The schema, which `supabase/migrations/` holds                                                     |
|                                                            | The dashboard's settings, listed in [releasing.md](releasing.md), and the `profile-photo` function |

**The file is as sensitive as the database.** This repository is public: a copy
never goes into it, into an issue, or into a CI artifact. Nor into cloud storage
unless encrypted first.

## Get rows back

A few rows lost, the project still there:

```bash
scripts/db-restore.sh ~/ChessTrainer-backups/<file>.dump
```

This loads the copy into a Postgres on this machine and leaves it running, with
the commands to open and delete it. Find the rows there and write them back by
hand. Production is not touched.

## Rebuild from nothing

The project is gone, or beyond repair:

1. Create a Supabase project in the EU, on the same major version of Postgres.
2. Apply the migrations: `supabase link`, then `supabase db push --remote`.
3. Fill it. The script refuses a project that already has a player.

   ```bash
   RESTORE_DB_URL='<session pooler address, without its password>' \
     scripts/db-restore.sh ~/ChessTrainer-backups/<file>.dump --to-project
   ```

4. Delete the accounts that asked to be deleted since the copy was made: the
   restore brings them back.
5. Redo the dashboard settings and deploy the `profile-photo` function.
6. Point the site at the new project: the Netlify variables, the GitHub secrets,
   then a release.

## How far this is proven

`scripts/db-backup.test.sh` makes a copy, restores it into an empty database and
compares every row, on every pull request. It runs on plain Postgres with the
columns of Supabase's `auth` tables that are awkward to restore. A restore into a
real, new Supabase project has not been tried.
