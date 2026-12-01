# SSL'27 live event portal

A live portal for School Sports League 2027 at `/portal`, next to the cloned landing page at `/`.
Supabase provides the database, staff sign-in and realtime updates.

## Setup

You need Node 24, a Supabase project and (to deploy) a Vercel project.

1. **Install and check.** `npm ci`, then `npm run check` (lint, types, tests, build).
2. **Environment.** Copy the variables below into `.env.local` for development and into the Vercel
   project (Production and Preview) for deployment.

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   PORTAL_DEMO_LOGIN=true          # one-click demo sign-in on /portal/login; leave unset for real use
   PORTAL_DEMO_PASSWORD=...        # password of the seeded demo accounts; server-only, mark it sensitive
   PORTAL_DEMO_PASSCODE=...        # optional: a passcode a device must enter before the demo buttons show
   ANTHROPIC_API_KEY=...           # optional, server-only: lets an AI model write recap drafts
   ```

   The two `NEXT_PUBLIC_` values are public by design (row level security protects the data). The
   others are only read on the server and never reach the browser.
3. **Database.** Run every file in `supabase/migrations/` in name order (Supabase CLI: `supabase db push`,
   or paste each into the SQL editor). They create the tables, access rules, write functions, views,
   realtime broadcasts and the `gallery` storage bucket.
4. **Demo data (optional).** Load or reset it with one command (needs `psql`):

   ```bash
   SUPABASE_DB_URL='postgresql://...' PORTAL_DEMO_PASSWORD='...' npm run portal:reseed
   ```

   `SUPABASE_DB_URL` is the database connection string (Supabase dashboard → Connect → Session pooler,
   with your database password); `PORTAL_DEMO_PASSWORD` must match the one in Vercel. It runs
   `supabase/seed.sql`, `scripts/portal/demo-users.sql` and `supabase/seed-recaps.sql` in order and stops
   at the first error. It replaces everything in the current edition, real staff rows included. Without
   `psql`, paste the three files into the SQL editor in that order, replacing `__DEMO_PASSWORD__`. Files
   uploaded to the gallery are not removed by a re-seed; delete them from the gallery desk first.
5. **Run.** `npm run dev` and open `http://localhost:3000/portal`. The landing page stays at `/`.
6. **Deploy.** Vercel builds every push. Functions run in Mumbai (`bom1`). The portal branch gets a
   preview URL; production follows `master`.

## Demo accounts

Seeded by `scripts/portal/demo-users.sql`. The sign-in page offers a one-click button for each when
`PORTAL_DEMO_LOGIN=true` and `PORTAL_DEMO_PASSWORD` is set. Production currently runs this way, open to
anyone.

Limits on demo accounts (any `@demo.ssl27.example` user): they can't upload gallery photos or freeze the
edition. This is enforced in the database (`private.is_demo_account()` in `add_photo`,
`archive_current_edition` and the storage upload policy), not only hidden in the app, because a
signed-in session's token could otherwise call those directly. Everything else a demo organiser can do
(scoring, corrections, schedule, announcements, recaps, settings, removing photos) still works, so
visitors can change the demo data: re-seed to reset it. The limits apply wherever this database is
used, previews included.

Optional passcode: set `PORTAL_DEMO_PASSCODE` and each device must enter it once before the buttons
show (it keeps an httpOnly cookie for a year holding an HMAC of the passcode, never the passcode itself;
the sign-in action checks it too). Changing it locks every device out; people already signed in as a
demo account stay signed in until they sign out, so also change `PORTAL_DEMO_PASSWORD` and re-seed to
end those sessions.

| Role | Email | Name | Scope |
| --- | --- | --- | --- |
| organiser | organiser@demo.ssl27.example | Anjali Rao | the whole event |
| coordinator | coordinator@demo.ssl27.example | Farhan Siddiqui | football |
| scorer | scorer@demo.ssl27.example | Deepa Nair | Basketball court 1 |
| coach | coach@demo.ssl27.example | Rahul Menon | Saffron Dunes Academy |

In the demo, the scorer's court (Basketball court 1) has the boys' basketball final live, and the
coach's school is playing the live girls' football final.

Real staff sign in with a 6-digit email code; nobody can sign up. To add someone, invite them in
Supabase (Authentication → Users → Invite), then give them a role:

```sql
insert into public.staff (user_id, display_name, role, sport_id, court_id, school_id)
select id, 'Full Name', 'scorer', null, (select id from public.courts where slug = 'basketball-court-1'), null
  from auth.users where email = 'person@school.example';
-- organiser: all scope columns null; coordinator: sport_id; scorer: court_id; coach: school_id
```

## Layout

| Path | What it is |
| --- | --- |
| `src/app/(site)/` | The landing page, unchanged. Its own root layout loads `ssl.css`. |
| `src/app/portal/` | The portal, with a separate root layout and its own `portal.css` (Tailwind + SSL tokens). |
| `src/components/portal/` | Portal components. `live.tsx` holds the realtime subscriptions. |
| `src/lib/portal/` | Types, formatting, server-side data reads, role checks. |
| `src/lib/supabase/` | Supabase clients for server and browser. `src/proxy.ts` refreshes staff sessions on `/portal`. |
| `supabase/migrations/` | Schema, access rules, write functions, realtime broadcasts. |
| `supabase/seed.sql` | Invented demo data, generated by `scripts/portal/generate-seed.mjs`. |
| `supabase/seed-recaps.sql` | Day 1 and 2 recaps, generated from the seeded results by `scripts/portal/generate-recaps.mts`. |
| `scripts/portal/demo-users.sql` | Demo staff accounts (password filled in when run, never committed). |

Moving between `/` and `/portal` is a full page load, because they have separate root layouts.

## Pages

Public: `/portal` (today), `/portal/live`, `/portal/schedule`, `/portal/standings`, `/portal/sports/[slug]`,
`/portal/schools/[slug]`, `/portal/matches/[id]`, `/portal/announcements`, `/portal/recaps` and `/portal/recaps/[day]`,
`/portal/records`, `/portal/gallery`, `/portal/archive` and `/portal/archive/[slug]`.

Display and venue: `/portal/screen` (big screen for venue displays), `/portal/courts` and
`/portal/courts/[slug]` (what's on at each court, the page each court's QR code opens), `/portal/venue`
(illustrative map and day-by-day guide), `/portal/matches/[id]/card` (1080 × 1350 PNG result card).

Staff: `/portal/login`, `/portal/admin` (role dashboard), `/portal/admin/matches/[id]` (scoring desk),
`/portal/admin/schedule`, `/portal/admin/announcements`, `/portal/admin/settings`, `/portal/admin/audit`
`/portal/admin/qr` (printable court QR codes, six per A4 page), `/portal/admin/recaps` and `/portal/admin/gallery`
for organisers.

## Daily recaps

Each day's recap is written from that day's finished matches. `src/lib/portal/recap.ts` works out the facts
(titles and medals decided, the closest and widest results, the table before and after the day with its
biggest climber, and standout performances from times, marks and player stats) and has a template writer.

On `/portal/admin/recaps` an organiser generates a draft, edits it, saves it as a draft, publishes or
unpublishes it. Generating calls `POST /portal/admin/recaps/generate` (organisers only). That route asks
Claude (`src/lib/portal/recap-ai.ts`, model `claude-opus-5-5`, structured JSON output, facts only) when
`ANTHROPIC_API_KEY` is set on the server, and uses the template when it isn't, or when the call fails or
the model declines. The key is only read on the server; the browser receives the finished text. Saving
goes through `save_recap`, which writes the audit log (published, unpublished, saved; title, status, who
wrote it and word count before and after). The facts are rebuilt on the server when a draft is saved,
not taken from the browser.

Names: recaps name athletes only when public names are on and the school has confirmed consent. If names
are turned off later, public pages show each published recap re-written from the results without names
(`getPublicRecaps` in `recap-server.ts`), so names never leak through older text.

The home page and the announcements page link to the latest recap.

## Records

`/portal/records` shows the best time or mark in every athletics and swimming event and the highest team
score per sport and gender (goals, points, runs, and for volleyball points across sets). They are worked
out from final results whenever the page loads (`src/lib/portal/records.ts`), so a new result updates them
at once; the first to reach a mark holds it if it is equalled. Each links to its match and is compared with
the best from archived editions. Names follow the public-names setting.

## Gallery

`/portal/gallery` groups photos by day and sport. The seed has placeholder artwork only
(static SVGs in `public/sites/ssl/gallery`, drawn by `scripts/portal/generate-placeholders.mjs`: each
sport's own court, pitch, track or pool markings in its colours, three framings each, no people). The
first eight photos load at once; the rest load as the visitor scrolls. Organisers upload
JPEG, PNG or WebP files (up to 8 MB) on `/portal/admin/gallery`; the file goes from the browser to the
`gallery` storage bucket (organisers only), then `add_photo` records it. It refuses a photo unless the
organiser confirms no student can be identified, or that consent is on file. Removing a photo deletes its
file too. Both are in the audit log.

## Season archive

`editions` holds every edition with a `status` (live or archived). `/portal/archive` lists them and
`/portal/archive/[slug]` shows an archived edition's final standings, medal table and records, copied into
`edition_standings` and `edition_records` when it was frozen. The public read records through the
`archived_records` view, which hides athletes' names when public names are off (Supabase's advisor flags
it as a security-definer view; that is deliberate, the base table is organisers-only).

The seed includes **Sample edition 2026**, clearly labelled as invented: no 2026 edition took place, and
School Sports League 2027 is the founding edition. Delete it (`delete from editions where is_sample`)
before real use.

When the event ends, an organiser freezes it from settings: type the edition's slug, and tick a box if
some matches are unfinished. `archive_current_edition` snapshots the standings and records, marks the
edition archived and logs it. After that no match can be scored, moved or corrected, and every page shows a
banner linking to the archive.

Squads and performers: every school has a full squad for each sport it entered (14 for cricket and
football, 10 for basketball and volleyball, a player and a reserve in racquet sports), with squad
numbers. Only individual-sport athletes are sent with every page; squads load on the pages that show
them. `/portal/performers` ranks goals, points, runs and wickets from `player_stats` (per-player rows
that add up to each team's score; in the demo these come from the seed, as the scoring desk records
team scores only), and fastest times and best marks from the results. Organisers pick a player of the
day at `/portal/admin/player-of-the-day`. All of it follows the public-names setting.

Crests: each school gets a shield in its colour with two initials (the first letters of its name's first
two words), drawn in code (`src/components/portal/Crest.tsx`, `src/lib/portal/crest.ts`). Two schools
can share initials (Mango Monsoon and Malabar Monsoon are both MM); their colours differ, and wherever a
school is named in text the full name is used. The crest never shows digits.

The coach's desk (`/portal/admin` for coaches) shows the next two hours, today's timeline with court and
opponent for every team and athlete, results so far, rank and squads.

Following a school: visitors pick a school on the home page or a school page. It is kept in an
`ssl_follow` cookie on their device (the school's slug only, one year, no account), and the home page
then leads with that school.

Result cards use Inter from `assets/fonts` (OFL, see `LICENSE-Inter.txt`) and the SSL logo; both are
bundled with the deployment through `outputFileTracingIncludes` in `next.config.ts`.

The standings rank by points (default) or medals (`?by=medals`): gold, silver, bronze, then points.

## Roles

| Role | Scope | Can |
| --- | --- | --- |
| organiser | whole event | everything, including settings and the points table |
| coordinator | one sport | score, reschedule, postpone or cancel, reopen results, post that sport's announcements |
| scorer | one court | score matches on that court |
| coach | one school | read-only school desk: fixtures, squad (even when public names are off), points |

Every write goes through a database function (`update_score`, `set_match_status`, `undo_last_score`,
`finalize_match`, `reopen_match`, `reschedule_match`, `post_announcement`, `update_announcement`,
`set_setting`, `set_points_rule`) that checks the caller's role and scope. Tables have no write
policies, so nothing can be written any other way. Scoring sends the version the scorer last saw,
and a stale version is rejected, so two scorers can't overwrite each other.

## Points configuration

The Baton of Pride is decided by points per final place, held in `points_rules` (place → points). The
placeholder is **10 for 1st, 6 for 2nd, 3 for 3rd**, and nothing below that. Organisers change it at
`/portal/admin/settings` → points table (places 1 to 8; leave a place empty to award nothing). The change
applies to every result already recorded, and the standings, ledgers and big screen update at once. Each
change is in the audit log.

Where points come from: a final place is recorded in `results` when a final, a bronze-medal match or a
race final is finished, tied to that match. `points_ledger` (a view) joins each result to the current
points table, so every point a school holds is one row linking to its result and match; each school
page lists them. Ties in the table are split by golds, then silvers, then bronzes, then alphabetically.
`/portal/standings?by=medals` ranks by golds, silvers, bronzes, then points.

Corrections: an organiser or the sport's coordinator reopens a final result with a reason
(`reopen_match`). Its points are revoked at once, the old result is kept on record (shown on the match
page and in the audit log), and finishing the match again records the corrected places.

## Winner logic and tests

When a scorer taps "finish", `decideResult` in `src/lib/portal/format.ts` fills in the places from the
score and flags anything the score alone can't settle: level scores, a sets match nobody has won yet,
lanes without a time. Its tests (`format.test.ts`, one group per sport) run with `npm run test`, as part
of `npm run check`, and in CI.

## Audit log

Every match change is in `score_events` with the full state after it. The `match_audit` view pairs
each entry with the state before it. A reschedule stores its own before-state, since it can be the
first entry. Announcement, settings and points-table changes go to `admin_log`. Both are listed,
newest first, on `/portal/admin/audit`, with filters for sport, match and person. Seeded history is
dated January 2027, so the page lists today's changes before it.

## Schedule changes

Moving, postponing or cancelling a match on `/portal/admin/schedule` suggests an announcement
describing the change. The organiser or coordinator can edit it or untick it. `reschedule_match`
posts it in the same transaction as the change.

## Realtime

Database functions broadcast with `realtime.send` on public topics:
`live` (every match change), `match:<id>` (one match, with its scoring log entry), `standings` and
`announcements`. Pages load from the server first, then apply broadcasts. After a dropped connection
the page reloads its data.

## Athletes' names

The public sees an athlete's name only when the `public_athlete_names` setting is on **and** the athlete's
school has confirmed consent (`athletes.consent_public`). Otherwise pages show the school. Organisers
switch this off in settings. The demo data is invented, so names are on.

## Not-found pages

Unknown `/portal/...` addresses, and links to a match, school, sport, court, recap or edition that
doesn't exist, show the portal's own not-found page (with its menu and demo banner) and a 404 status.
Any other unknown address shows `src/app/global-not-found.tsx` (enabled by `experimental.globalNotFound`
in `next.config.ts`, needed because the landing page and portal have separate root layouts).

## Demo data

The demo is frozen at day 4, 14:45: days 1 to 3 are final, 13 of the 16 finals are decided, three are
live (boys' basketball, girls' football, girls' table tennis) and three are still to come (squash boys
and girls, girls' basketball). 35 of the 50 schools have points. Recaps and players of the day cover days
1 to 3. Statuses come from the data, not the clock. Every page, the big screen and every result
card say the data is invented. To reset: `npm run portal:reseed` (step 4 of Setup). To regenerate the recaps after changing
the seed generator: load `seed.sql`, then `npx tsx --env-file=.env.local scripts/portal/generate-recaps.mts`.

## Before real use

Accounts and sign-in
- Unset `PORTAL_DEMO_LOGIN`, `PORTAL_DEMO_PASSWORD` and `PORTAL_DEMO_PASSCODE` in Vercel, and delete the four
  `@demo.ssl27.example` users (Authentication → Users).
- Email codes: in Supabase, Authentication → Email Templates → Magic Link, include `{{ .Token }}` so the
  email carries the 6-digit code. Set up custom SMTP; the built-in sender is rate limited.
- Turn on leaked-password protection (Authentication → Settings).
- Add the real staff with their roles (see Demo accounts).

Data
- Replace the demo data: delete the seeded schools, athletes, matches, results, announcements, recaps,
  player stats and photos, or start from a fresh project with only the migrations.
- Load real schools, athletes and the schedule. Set `consent_public` only where the school has confirmed
  consent; decide whether `public_athlete_names` starts on or off.
- Set the points table (placeholder 10 / 6 / 3).
- Delete the sample edition (`delete from public.editions where is_sample`), and replace the gallery
  placeholders with real photos.
- Remove the demo clock: `delete from public.settings where key in ('demo_now', 'demo_data')`, so the
  portal uses the real time and the demo banners disappear.

Content and checks
- Decide on the AI recap writer: set `ANTHROPIC_API_KEY` to use it (drafts still need an organiser to
  publish), or leave it unset for template recaps.
- Free text (announcements, recap edits, correction reasons, photo captions) is published as typed:
  staff should not put students' names in it while names are off.
- Print the court QR codes from `/portal/admin/qr` once the courts are final.
- Point a custom domain at the Vercel project, and add the landing page's link to `/portal` when ready.
