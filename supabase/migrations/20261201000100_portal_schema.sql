-- SSL'27 live event portal: core schema.
-- Public data is readable by anyone; every write goes through the functions in the next migration.

create type public.match_status as enum ('scheduled', 'live', 'paused', 'final', 'postponed', 'cancelled');
create type public.score_format as enum ('goals', 'points', 'runs_wickets', 'sets', 'time', 'distance');
create type public.stage_kind as enum ('heat', 'quarterfinal', 'semifinal', 'bronze', 'final');
create type public.gender as enum ('boys', 'girls', 'mixed');
create type public.staff_role as enum ('organiser', 'coordinator', 'scorer', 'coach');
create type public.announcement_priority as enum ('info', 'important', 'urgent');

-- One row per yearly edition of the league.
create table public.editions (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  city text not null,
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false
);

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  short_name text not null,
  city text not null,
  colour text not null,
  is_fictional boolean not null default false
);

create table public.sports (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  format public.score_format not null,
  team boolean not null,
  surface text not null,      -- colour of the sport's lane on the landing page
  on_surface text not null,   -- text colour used on that surface
  sort smallint not null,
  rules jsonb not null default '{}'::jsonb   -- e.g. sets to win, points per set, overs per innings
);

create table public.courts (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  area text not null,
  sport_id smallint references public.sports (id)
);

-- A contest within a sport, e.g. "football, girls" or "swimming, 50m freestyle, boys".
create table public.categories (
  id smallint primary key,
  edition_id smallint not null references public.editions (id),
  sport_id smallint not null references public.sports (id),
  gender public.gender not null,
  event text,                 -- for sports with several events (athletics, swimming)
  name text not null,
  slug text not null unique,
  format public.score_format not null
);

create table public.athletes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  sport_id smallint not null references public.sports (id),
  display_name text not null,
  gender public.gender not null,
  class smallint not null check (class between 9 and 12),
  consent_public boolean not null default false,   -- school has confirmed consent to show the name publicly
  is_fictional boolean not null default false
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  edition_id smallint not null references public.editions (id),
  category_id smallint not null references public.categories (id),
  stage public.stage_kind not null,
  label text not null,                 -- "Quarter-final 2", "Heat 1", "Final"
  court_id smallint references public.courts (id),
  scheduled_at timestamptz not null,
  status public.match_status not null default 'scheduled',
  period text,                         -- "2nd half", "Set 3", "Innings 2"
  version integer not null default 0,  -- optimistic concurrency for scorers
  started_at timestamptz,
  ended_at timestamptz,
  winner_to uuid references public.matches (id),
  winner_to_slot smallint,
  loser_to uuid references public.matches (id),
  loser_to_slot smallint,
  updated_at timestamptz not null default now()
);
create index matches_category_idx on public.matches (category_id);
create index matches_court_idx on public.matches (court_id);
create index matches_schedule_idx on public.matches (scheduled_at);
create index matches_status_idx on public.matches (status);

-- A side, team or lane in a match. school_id is null until an earlier round decides it.
create table public.match_sides (
  match_id uuid not null references public.matches (id) on delete cascade,
  slot smallint not null check (slot between 1 and 8),
  school_id uuid references public.schools (id),
  athlete_id uuid references public.athletes (id),
  score jsonb not null default '{}'::jsonb,
  place smallint,
  is_winner boolean,
  primary key (match_id, slot)
);
create index match_sides_school_idx on public.match_sides (school_id);
create index match_sides_athlete_idx on public.match_sides (athlete_id);

-- Append-only log. Every scoring action stores the full score state after it, so undo is exact.
create table public.score_events (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches (id) on delete cascade,
  kind text not null check (kind in ('start', 'score', 'status', 'undo', 'final', 'reopen', 'reschedule')),
  snapshot jsonb not null,
  note text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  reverted_at timestamptz             -- set when an undo takes this scoring step back
);
create index score_events_match_idx on public.score_events (match_id, id desc);

-- Points per final place. Edit these rows to change the scoring; standings follow immediately.
create table public.points_rules (
  edition_id smallint not null references public.editions (id),
  place smallint not null check (place > 0),
  points smallint not null check (points >= 0),
  primary key (edition_id, place)
);

-- Final places in a category, each tied to the match that decided it. Corrections revoke a row
-- (keeping it for the record) and add a new one, so every point can be traced and audited.
create table public.results (
  id uuid primary key default gen_random_uuid(),
  category_id smallint not null references public.categories (id),
  match_id uuid not null references public.matches (id),
  place smallint not null check (place > 0),
  school_id uuid not null references public.schools (id),
  athlete_id uuid references public.athletes (id),
  recorded_by uuid references auth.users (id),
  recorded_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id),
  revoke_reason text
);
create unique index results_one_live_place on public.results (category_id, place) where revoked_at is null;
create index results_school_idx on public.results (school_id);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  edition_id smallint not null references public.editions (id),
  title text not null,
  body text not null,
  priority public.announcement_priority not null default 'info',
  sport_id smallint references public.sports (id),
  pinned boolean not null default false,
  published_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

create table public.settings (
  key text primary key,
  value jsonb not null,
  description text
);

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role public.staff_role not null,
  sport_id smallint references public.sports (id),
  court_id smallint references public.courts (id),
  school_id uuid references public.schools (id),
  constraint staff_scope check (
    (role = 'organiser' and sport_id is null and court_id is null and school_id is null)
    or (role = 'coordinator' and sport_id is not null and court_id is null and school_id is null)
    or (role = 'scorer' and court_id is not null and sport_id is null and school_id is null)
    or (role = 'coach' and school_id is not null and sport_id is null and court_id is null)
  )
);

-- Every point a school holds, one row per live result, with the match it came from.
create view public.points_ledger with (security_invoker = true) as
select
  r.id as result_id,
  r.school_id,
  r.category_id,
  r.match_id,
  r.athlete_id,
  r.place,
  pr.points,
  r.recorded_at
from public.results r
join public.categories c on c.id = r.category_id
join public.points_rules pr on pr.edition_id = c.edition_id and pr.place = r.place
where r.revoked_at is null;

create view public.school_standings with (security_invoker = true) as
select
  s.id as school_id,
  coalesce(sum(l.points), 0)::int as points,
  count(*) filter (where l.place = 1)::int as firsts,
  count(*) filter (where l.place = 2)::int as seconds,
  count(*) filter (where l.place = 3)::int as thirds,
  max(l.recorded_at) as last_scored_at
from public.schools s
left join public.points_ledger l on l.school_id = s.id
group by s.id;

-- Row level security: public tables are readable by everyone; nothing is writable directly.
alter table public.editions enable row level security;
alter table public.schools enable row level security;
alter table public.sports enable row level security;
alter table public.courts enable row level security;
alter table public.categories enable row level security;
alter table public.athletes enable row level security;
alter table public.matches enable row level security;
alter table public.match_sides enable row level security;
alter table public.score_events enable row level security;
alter table public.points_rules enable row level security;
alter table public.results enable row level security;
alter table public.announcements enable row level security;
alter table public.settings enable row level security;
alter table public.staff enable row level security;

create policy "public read" on public.editions for select to anon, authenticated using (true);
create policy "public read" on public.schools for select to anon, authenticated using (true);
create policy "public read" on public.sports for select to anon, authenticated using (true);
create policy "public read" on public.courts for select to anon, authenticated using (true);
create policy "public read" on public.categories for select to anon, authenticated using (true);
create policy "public read" on public.matches for select to anon, authenticated using (true);
create policy "public read" on public.match_sides for select to anon, authenticated using (true);
create policy "public read" on public.score_events for select to anon, authenticated using (true);
create policy "public read" on public.points_rules for select to anon, authenticated using (true);
create policy "public read" on public.results for select to anon, authenticated using (true);
create policy "public read" on public.announcements for select to anon, authenticated using (published_at <= now());
create policy "public read" on public.settings for select to anon, authenticated using (true);
-- athletes and staff get their policies in the next migration, once the role helpers exist.
