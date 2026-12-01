-- Squads and top performers.
-- * athletes.squad_no: a squad (shirt) number for team players.
-- * player_stats: per-player contributions to a match (goals, points, runs, wickets). The school is
--   stored on each row so totals can be shown by school even when athletes' names are hidden.
-- * player_of_day: one pick per event day, made by an organiser.

alter table public.athletes add column squad_no smallint;

create table public.player_stats (
  match_id uuid not null references public.matches (id) on delete cascade,
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  stat text not null check (stat in ('goals', 'points', 'runs', 'wickets')),
  value integer not null check (value >= 0),
  primary key (match_id, athlete_id, stat)
);
create index player_stats_athlete_idx on public.player_stats (athlete_id);
alter table public.player_stats enable row level security;
create policy "public read" on public.player_stats for select to anon, authenticated using (true);

-- Totals per player and stat, with the sport and gender of the category they were scored in.
create view public.player_totals with (security_invoker = true) as
select
  ps.athlete_id,
  ps.school_id,
  c.sport_id,
  c.gender,
  ps.stat,
  sum(ps.value)::int as total,
  count(distinct ps.match_id)::int as matches
from public.player_stats ps
join public.matches m on m.id = ps.match_id
join public.categories c on c.id = m.category_id
group by ps.athlete_id, ps.school_id, c.sport_id, c.gender, ps.stat;

create table public.player_of_day (
  edition_id smallint not null references public.editions (id),
  day smallint not null check (day between 1 and 4),
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  reason text not null,
  picked_by uuid references auth.users (id) on delete set null,
  picked_at timestamptz not null default now(),
  primary key (edition_id, day)
);
alter table public.player_of_day enable row level security;
create policy "public read" on public.player_of_day for select to anon, authenticated using (true);

alter table public.admin_log drop constraint admin_log_entity_check;
alter table public.admin_log add constraint admin_log_entity_check check (entity in ('announcement', 'setting', 'points_rule', 'player_of_day'));

-- Organisers pick (or clear, with a null athlete) the player of the day.
create function public.set_player_of_day(p_day smallint, p_athlete uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ed smallint := (select id from public.editions where is_current);
  old public.player_of_day;
  a public.athletes;
begin
  if not private.is_organiser() then
    raise exception 'only organisers pick the player of the day' using errcode = '42501';
  end if;
  if p_day not between 1 and 4 then
    raise exception 'the event runs from day 1 to day 4';
  end if;
  select * into old from public.player_of_day where edition_id = ed and day = p_day;

  if p_athlete is null then
    delete from public.player_of_day where edition_id = ed and day = p_day;
    if old.athlete_id is not null then
      perform private.admin_audit('player of the day cleared', 'player_of_day', p_day::text, null, 'Day ' || p_day,
        jsonb_build_object('athlete_id', old.athlete_id, 'reason', old.reason), null);
    end if;
    return;
  end if;

  if coalesce(trim(p_reason), '') = '' then
    raise exception 'say why they are the player of the day';
  end if;
  select * into a from public.athletes where id = p_athlete;
  if not found then
    raise exception 'athlete not found';
  end if;

  insert into public.player_of_day (edition_id, day, athlete_id, school_id, reason, picked_by)
  values (ed, p_day, a.id, a.school_id, trim(p_reason), (select auth.uid()))
  on conflict (edition_id, day) do update
    set athlete_id = excluded.athlete_id, school_id = excluded.school_id, reason = excluded.reason,
        picked_by = excluded.picked_by, picked_at = now();

  perform private.admin_audit('player of the day picked', 'player_of_day', p_day::text, a.sport_id,
    'Day ' || p_day || ': ' || a.display_name,
    case when old.athlete_id is null then null else jsonb_build_object('athlete_id', old.athlete_id, 'reason', old.reason) end,
    jsonb_build_object('athlete_id', a.id, 'reason', trim(p_reason)));
end;
$$;

revoke execute on function public.set_player_of_day(smallint, uuid, text) from public, anon;
grant execute on function public.set_player_of_day(smallint, uuid, text) to authenticated;
