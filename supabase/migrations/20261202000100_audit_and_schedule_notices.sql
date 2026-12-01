-- Audit log and automatic schedule-change announcements.
--
-- Match changes are already recorded in score_events with the full state after each change.
-- Snapshots now also carry the start time and court, so reschedules show what moved, and the
-- audit view pairs every entry with the state before it. Announcement and settings changes,
-- which have no match, go to admin_log, which only organisers can read.

-- ------------------------------------------------------------ snapshots include time and court
create or replace function private.snapshot(p_match uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'status', m.status,
    'period', m.period,
    'scheduled_at', m.scheduled_at,
    'court_id', m.court_id,
    'sides', coalesce((
      select jsonb_agg(jsonb_build_object('slot', s.slot, 'score', s.score, 'place', s.place, 'is_winner', s.is_winner) order by s.slot)
      from public.match_sides s where s.match_id = m.id), '[]'::jsonb))
  from public.matches m where m.id = p_match
$$;

-- ------------------------------------------------------------ admin log
create table public.admin_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references auth.users (id) on delete set null,
  actor_name text not null,
  action text not null,               -- e.g. 'announcement posted', 'setting changed'
  entity text not null check (entity in ('announcement', 'setting', 'points_rule')),
  entity_id text,
  sport_id smallint references public.sports (id),
  summary text not null,
  before jsonb,
  after jsonb
);
create index admin_log_at_idx on public.admin_log (at desc);
alter table public.admin_log enable row level security;
create policy "organisers read" on public.admin_log for select to authenticated using (private.is_organiser());

create function private.admin_audit(p_action text, p_entity text, p_entity_id text, p_sport smallint, p_summary text, p_before jsonb, p_after jsonb)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.admin_log (actor, actor_name, action, entity, entity_id, sport_id, summary, before, after)
  values ((select auth.uid()), coalesce((select display_name from public.staff where user_id = (select auth.uid())), 'system'),
          p_action, p_entity, p_entity_id, p_sport, p_summary, p_before, p_after)
$$;

-- Every match change with the state before and after it, and who made it.
-- Reads score_events and staff with the caller's own rights: staff names resolve only for organisers.
create view public.match_audit with (security_invoker = true) as
select
  e.id,
  e.created_at as at,
  e.match_id,
  c.sport_id,
  e.kind,
  e.note,
  e.created_by as actor,
  st.display_name as actor_name,
  lag(e.snapshot) over (partition by e.match_id order by e.id) as before,
  e.snapshot as after,
  e.reverted_at
from public.score_events e
join public.matches m on m.id = e.match_id
join public.categories c on c.id = m.category_id
left join public.staff st on st.user_id = e.created_by;
revoke select on public.match_audit from anon;

-- ------------------------------------------------------------ announcements, now logged
create function private.insert_announcement(p_title text, p_body text, p_priority public.announcement_priority, p_sport smallint, p_pinned boolean, p_reason text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  a public.announcements;
begin
  insert into public.announcements (edition_id, title, body, priority, sport_id, pinned, created_by)
  values ((select id from public.editions where is_current), p_title, p_body, p_priority, p_sport, p_pinned, (select auth.uid()))
  returning * into a;
  perform private.admin_audit('announcement posted', 'announcement', a.id::text, p_sport,
    coalesce(p_reason || ': ', '') || p_title, null, to_jsonb(a) - 'created_by' - 'edition_id');
  perform realtime.send(jsonb_build_object('id', a.id), 'changed', 'announcements', false);
  return a.id;
end;
$$;

create or replace function public.post_announcement(p_title text, p_body text, p_priority public.announcement_priority, p_sport smallint, p_pinned boolean)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me public.staff := private.my_staff();
begin
  if me.role is null or me.role not in ('organiser', 'coordinator') then
    raise exception 'only organisers and coordinators can post announcements' using errcode = '42501';
  end if;
  if me.role = 'coordinator' and p_sport is distinct from me.sport_id then
    raise exception 'coordinators post announcements for their own sport' using errcode = '42501';
  end if;
  return private.insert_announcement(p_title, p_body, p_priority, p_sport, p_pinned, null);
end;
$$;

create or replace function public.update_announcement(p_id uuid, p_pinned boolean, p_delete boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me public.staff := private.my_staff();
  a public.announcements;
begin
  select * into a from public.announcements where id = p_id;
  if not found then
    raise exception 'announcement not found';
  end if;
  if not (me.role = 'organiser' or (me.role = 'coordinator' and a.sport_id = me.sport_id)) then
    raise exception 'not allowed to change this announcement' using errcode = '42501';
  end if;

  if p_delete then
    delete from public.announcements where id = p_id;
    perform private.admin_audit('announcement deleted', 'announcement', p_id::text, a.sport_id, a.title,
      to_jsonb(a) - 'created_by' - 'edition_id', null);
  else
    update public.announcements set pinned = p_pinned where id = p_id;
    perform private.admin_audit(case when p_pinned then 'announcement pinned' else 'announcement unpinned' end, 'announcement', p_id::text, a.sport_id, a.title,
      jsonb_build_object('pinned', a.pinned), jsonb_build_object('pinned', p_pinned));
  end if;
  perform realtime.send(jsonb_build_object('id', p_id), 'changed', 'announcements', false);
end;
$$;

-- ------------------------------------------------------------ settings and points table, now logged
create or replace function public.set_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  old jsonb;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can change settings' using errcode = '42501';
  end if;
  select value into old from public.settings where key = p_key;
  if not found then
    raise exception 'unknown setting %', p_key;
  end if;
  update public.settings set value = p_value where key = p_key;
  if old is distinct from p_value then
    perform private.admin_audit('setting changed', 'setting', p_key, null, p_key,
      jsonb_build_object('value', old), jsonb_build_object('value', p_value));
  end if;
  perform private.broadcast_standings();
end;
$$;

create or replace function public.set_points_rule(p_place smallint, p_points smallint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ed smallint := (select id from public.editions where is_current);
  old smallint;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can change the points table' using errcode = '42501';
  end if;
  select points into old from public.points_rules where edition_id = ed and place = p_place;
  if p_points is null then
    delete from public.points_rules where edition_id = ed and place = p_place;
  else
    insert into public.points_rules (edition_id, place, points) values (ed, p_place, p_points)
    on conflict (edition_id, place) do update set points = excluded.points;
  end if;
  if old is distinct from p_points then
    perform private.admin_audit('points changed', 'points_rule', p_place::text, null, 'Points for place ' || p_place,
      jsonb_build_object('points', old), jsonb_build_object('points', p_points));
    perform private.broadcast_standings();
  end if;
end;
$$;

-- ------------------------------------------------------------ reschedule, with an announcement
-- p_notice_title / p_notice_body: when given, an announcement goes out in the same transaction,
-- so a schedule change and its notice can never be out of step.
drop function public.reschedule_match(uuid, integer, timestamptz, smallint, public.match_status);

create function public.reschedule_match(
  p_match uuid, p_version integer, p_at timestamptz, p_court smallint, p_status public.match_status,
  p_notice_title text default null, p_notice_body text default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  ev jsonb;
begin
  if not private.can_manage(p_match) then
    raise exception 'only an organiser or the sport coordinator can change the schedule' using errcode = '42501';
  end if;
  m := private.lock_match(p_match, p_version);
  if m.status in ('live', 'paused', 'final') then
    raise exception 'a match that has started cannot be rescheduled';
  end if;
  if p_status not in ('scheduled', 'postponed', 'cancelled') then
    raise exception 'a rescheduled match must be scheduled, postponed or cancelled';
  end if;
  if p_at = m.scheduled_at and p_court is not distinct from m.court_id and p_status = m.status then
    raise exception 'nothing changed';
  end if;

  update public.matches
     set scheduled_at = p_at, court_id = p_court, status = p_status, version = version + 1, updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, 'reschedule', nullif(trim(coalesce(p_notice_body, '')), ''));
  perform private.broadcast_match(p_match, ev);

  if nullif(trim(coalesce(p_notice_body, '')), '') is not null then
    perform private.insert_announcement(
      coalesce(nullif(trim(p_notice_title), ''), 'Schedule change'), trim(p_notice_body), 'important',
      private.match_sport(p_match), false, 'Schedule change');
  end if;
  return m.version + 1;
end;
$$;

create function private.match_sport(p_match uuid)
returns smallint
language sql stable security definer set search_path = ''
as $$ select c.sport_id from public.matches m join public.categories c on c.id = m.category_id where m.id = p_match $$;

revoke all on function private.admin_audit(text, text, text, smallint, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function private.insert_announcement(text, text, public.announcement_priority, smallint, boolean, text) from public, anon, authenticated;
revoke all on function private.match_sport(uuid) from public, anon, authenticated;
revoke execute on function public.reschedule_match(uuid, integer, timestamptz, smallint, public.match_status, text, text) from public, anon;
grant execute on function public.reschedule_match(uuid, integer, timestamptz, smallint, public.match_status, text, text) to authenticated;
