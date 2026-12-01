-- SSL'27 portal: role checks, remaining policies, write functions and realtime broadcasts.
-- All writes go through these functions. Each one checks the caller's role and scope:
--   organiser   everything
--   coordinator one sport: scoring, schedule changes, corrections, that sport's announcements
--   scorer      one court: scoring matches on that court
--   coach       one school: read-only, including the school's athletes when public names are off

create schema if not exists private;
grant usage on schema private to anon, authenticated;

create function private.my_staff()
returns public.staff
language sql stable security definer set search_path = ''
as $$ select s.* from public.staff s where s.user_id = (select auth.uid()) $$;

create function private.is_organiser()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and role = 'organiser') $$;

create function private.public_names()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select (value)::boolean from public.settings where key = 'public_athlete_names'), false) $$;

-- Staff who may see a school's athletes even when public names are off.
create function private.staff_can_see_school(p_school uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.staff
    where user_id = (select auth.uid())
      and (role in ('organiser', 'coordinator', 'scorer') or (role = 'coach' and school_id = p_school))
  )
$$;

-- Organisers, the sport's coordinator, and the scorer of the match's court may score it.
create function private.can_score(p_match uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.staff st
    join public.matches m on m.id = p_match
    join public.categories c on c.id = m.category_id
    where st.user_id = (select auth.uid())
      and (st.role = 'organiser'
        or (st.role = 'coordinator' and st.sport_id = c.sport_id)
        or (st.role = 'scorer' and st.court_id = m.court_id))
  )
$$;

-- Schedule changes and corrections: organisers and the sport's coordinator.
create function private.can_manage(p_match uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.staff st
    join public.matches m on m.id = p_match
    join public.categories c on c.id = m.category_id
    where st.user_id = (select auth.uid())
      and (st.role = 'organiser' or (st.role = 'coordinator' and st.sport_id = c.sport_id))
  )
$$;

create policy "public read when names are shown" on public.athletes
  for select to anon, authenticated using (private.public_names() and consent_public);
create policy "staff read" on public.athletes
  for select to authenticated using (private.staff_can_see_school(school_id));

create policy "own staff row" on public.staff
  for select to authenticated using (user_id = (select auth.uid()) or private.is_organiser());

-- ---------------------------------------------------------------- shared steps

create function private.snapshot(p_match uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'status', m.status,
    'period', m.period,
    'sides', coalesce((
      select jsonb_agg(jsonb_build_object('slot', s.slot, 'score', s.score, 'place', s.place, 'is_winner', s.is_winner) order by s.slot)
      from public.match_sides s where s.match_id = m.id), '[]'::jsonb))
  from public.matches m where m.id = p_match
$$;

create function private.log_event(p_match uuid, p_kind text, p_note text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  ev public.score_events;
begin
  insert into public.score_events (match_id, kind, snapshot, note, created_by)
  values (p_match, p_kind, private.snapshot(p_match), p_note, (select auth.uid()))
  returning * into ev;
  return jsonb_build_object('id', ev.id, 'kind', ev.kind, 'snapshot', ev.snapshot, 'note', ev.note, 'created_at', ev.created_at);
end;
$$;

-- Sends a match's current state to everyone watching: the "live" feed and the match's own channel.
create function private.broadcast_match(p_match uuid, p_event jsonb default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  payload jsonb;
begin
  select jsonb_build_object(
    'id', m.id, 'status', m.status, 'period', m.period, 'version', m.version,
    'scheduled_at', m.scheduled_at, 'court_id', m.court_id,
    'started_at', m.started_at, 'ended_at', m.ended_at, 'updated_at', m.updated_at,
    'sides', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', s.slot, 'school_id', s.school_id, 'athlete_id', s.athlete_id,
        'score', s.score, 'place', s.place, 'is_winner', s.is_winner) order by s.slot)
      from public.match_sides s where s.match_id = m.id), '[]'::jsonb))
  into payload
  from public.matches m where m.id = p_match;

  perform realtime.send(payload, 'match', 'live', false);
  perform realtime.send(payload || jsonb_build_object('event', p_event), 'match', 'match:' || p_match::text, false);
end;
$$;

create function private.broadcast_standings()
returns void
language sql security definer set search_path = ''
as $$ select realtime.send(jsonb_build_object('at', now()), 'changed', 'standings', false) $$;

create function private.lock_match(p_match uuid, p_version integer)
returns public.matches
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
begin
  select * into m from public.matches where id = p_match for update;
  if not found then
    raise exception 'match not found';
  end if;
  if p_version is not null and m.version <> p_version then
    raise exception 'version_conflict: this match was updated by someone else, reload to see the latest score';
  end if;
  return m;
end;
$$;

-- ---------------------------------------------------------------- scoring

create function public.update_score(p_match uuid, p_version integer, p_sides jsonb, p_period text default null, p_note text default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  ev jsonb;
begin
  if not private.can_score(p_match) then
    raise exception 'not allowed to score this match' using errcode = '42501';
  end if;
  m := private.lock_match(p_match, p_version);
  if m.status not in ('live', 'paused') then
    raise exception 'start the match before scoring';
  end if;

  update public.match_sides s
     set score = x.score
    from jsonb_to_recordset(p_sides) as x(slot smallint, score jsonb)
   where s.match_id = p_match and s.slot = x.slot;

  update public.matches
     set period = coalesce(p_period, period), version = version + 1, updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, 'score', p_note);
  perform private.broadcast_match(p_match, ev);
  return m.version + 1;
end;
$$;

create function public.set_match_status(p_match uuid, p_version integer, p_status public.match_status, p_period text default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  ev jsonb;
begin
  if not private.can_score(p_match) then
    raise exception 'not allowed to change this match' using errcode = '42501';
  end if;
  m := private.lock_match(p_match, p_version);

  if p_status = 'final' then
    raise exception 'use finalize_match to finish a match';
  elsif p_status in ('postponed', 'cancelled') and not private.can_manage(p_match) then
    raise exception 'only an organiser or the sport coordinator can postpone or cancel' using errcode = '42501';
  elsif m.status = 'final' then
    raise exception 'this match is final; reopen it to make changes';
  elsif p_status = 'live' and m.status not in ('scheduled', 'paused', 'postponed') then
    raise exception 'cannot start a match that is %', m.status;
  elsif p_status = 'paused' and m.status <> 'live' then
    raise exception 'only a live match can be paused';
  end if;

  update public.matches
     set status = p_status,
         period = coalesce(p_period, period),
         started_at = case when p_status = 'live' and started_at is null then now() else started_at end,
         version = version + 1,
         updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, case when m.status = 'scheduled' and p_status = 'live' then 'start' else 'status' end, null);
  perform private.broadcast_match(p_match, ev);
  return m.version + 1;
end;
$$;

-- Takes back the most recent scoring step, restoring the score exactly as it was before it.
create function public.undo_last_score(p_match uuid, p_version integer)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  target public.score_events;
  prior public.score_events;
  ev jsonb;
begin
  if not private.can_score(p_match) then
    raise exception 'not allowed to score this match' using errcode = '42501';
  end if;
  m := private.lock_match(p_match, p_version);
  if m.status not in ('live', 'paused') then
    raise exception 'only a match in progress can be undone';
  end if;

  select * into target from public.score_events
   where match_id = p_match and kind = 'score' and reverted_at is null
   order by id desc limit 1;
  if not found then
    raise exception 'nothing to undo';
  end if;

  select * into prior from public.score_events
   where match_id = p_match and id < target.id and kind in ('start', 'score', 'reopen') and reverted_at is null
   order by id desc limit 1;

  update public.match_sides s
     set score = coalesce(x.score, '{}'::jsonb)
    from jsonb_to_recordset(coalesce(prior.snapshot -> 'sides', '[]'::jsonb)) as x(slot smallint, score jsonb)
   where s.match_id = p_match and s.slot = x.slot;
  if prior.id is null then
    update public.match_sides set score = '{}'::jsonb where match_id = p_match;
  end if;

  update public.score_events set reverted_at = now() where id = target.id;
  update public.matches
     set period = coalesce(prior.snapshot ->> 'period', period), version = version + 1, updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, 'undo', 'took back the last score');
  perform private.broadcast_match(p_match, ev);
  return m.version + 1;
end;
$$;

-- Ends a match with each side's place. Deciding matches record results (which carry the points),
-- and winners and losers move on to their next match.
create function public.finalize_match(p_match uuid, p_version integer, p_places jsonb)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  ev jsonb;
  scored boolean := false;
  win public.match_sides;
  lose public.match_sides;
begin
  if not private.can_score(p_match) then
    raise exception 'not allowed to score this match' using errcode = '42501';
  end if;
  m := private.lock_match(p_match, p_version);
  if m.status not in ('live', 'paused') then
    raise exception 'only a match in progress can be finished';
  end if;

  update public.match_sides s
     set place = x.place, is_winner = (x.place = 1)
    from jsonb_to_recordset(p_places) as x(slot smallint, place smallint)
   where s.match_id = p_match and s.slot = x.slot;

  if exists (select 1 from public.match_sides where match_id = p_match and school_id is not null and place is null) then
    raise exception 'give every side a place';
  end if;
  if (select count(*) from public.match_sides where match_id = p_match and place = 1) <> 1 then
    raise exception 'exactly one side must finish first';
  end if;

  update public.matches
     set status = 'final', ended_at = now(), version = version + 1, updated_at = now()
   where id = p_match;

  if m.stage = 'final' then
    insert into public.results (category_id, match_id, place, school_id, athlete_id, recorded_by)
    select m.category_id, p_match, s.place, s.school_id, s.athlete_id, (select auth.uid())
      from public.match_sides s
     where s.match_id = p_match and s.place <= 3 and s.school_id is not null;
    scored := true;
  elsif m.stage = 'bronze' then
    insert into public.results (category_id, match_id, place, school_id, athlete_id, recorded_by)
    select m.category_id, p_match, 3, s.school_id, s.athlete_id, (select auth.uid())
      from public.match_sides s
     where s.match_id = p_match and s.place = 1;
    scored := true;
  end if;

  select * into win from public.match_sides where match_id = p_match and place = 1;
  if m.winner_to is not null then
    update public.match_sides set school_id = win.school_id, athlete_id = win.athlete_id
     where match_id = m.winner_to and slot = m.winner_to_slot;
  end if;
  if m.loser_to is not null then
    select * into lose from public.match_sides where match_id = p_match and place = 2;
    update public.match_sides set school_id = lose.school_id, athlete_id = lose.athlete_id
     where match_id = m.loser_to and slot = m.loser_to_slot;
  end if;

  ev := private.log_event(p_match, 'final', null);
  perform private.broadcast_match(p_match, ev);
  if m.winner_to is not null then perform private.broadcast_match(m.winner_to); end if;
  if m.loser_to is not null then perform private.broadcast_match(m.loser_to); end if;
  if scored then perform private.broadcast_standings(); end if;
  return m.version + 1;
end;
$$;

-- Corrections: reopens a finished match. Its results are revoked (kept on record with the reason)
-- and the sides it sent forward are cleared, as long as those next matches have not started.
create function public.reopen_match(p_match uuid, p_version integer, p_reason text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  ev jsonb;
begin
  if not private.can_manage(p_match) then
    raise exception 'only an organiser or the sport coordinator can reopen a result' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'give a reason for the correction';
  end if;
  m := private.lock_match(p_match, p_version);
  if m.status <> 'final' then
    raise exception 'only a finished match can be reopened';
  end if;
  if exists (select 1 from public.matches where id in (m.winner_to, m.loser_to) and status <> 'scheduled') then
    raise exception 'a later match fed by this one has already started';
  end if;

  update public.results
     set revoked_at = now(), revoked_by = (select auth.uid()), revoke_reason = p_reason
   where match_id = p_match and revoked_at is null;

  if m.winner_to is not null then
    update public.match_sides set school_id = null, athlete_id = null where match_id = m.winner_to and slot = m.winner_to_slot;
  end if;
  if m.loser_to is not null then
    update public.match_sides set school_id = null, athlete_id = null where match_id = m.loser_to and slot = m.loser_to_slot;
  end if;

  update public.match_sides set place = null, is_winner = null where match_id = p_match;
  update public.matches
     set status = 'live', ended_at = null, version = version + 1, updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, 'reopen', p_reason);
  perform private.broadcast_match(p_match, ev);
  if m.winner_to is not null then perform private.broadcast_match(m.winner_to); end if;
  if m.loser_to is not null then perform private.broadcast_match(m.loser_to); end if;
  perform private.broadcast_standings();
  return m.version + 1;
end;
$$;

create function public.reschedule_match(p_match uuid, p_version integer, p_at timestamptz, p_court smallint, p_status public.match_status)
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

  update public.matches
     set scheduled_at = p_at, court_id = p_court, status = p_status, version = version + 1, updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, 'reschedule', null);
  perform private.broadcast_match(p_match, ev);
  return m.version + 1;
end;
$$;

-- ---------------------------------------------------------------- announcements and settings

create function public.post_announcement(p_title text, p_body text, p_priority public.announcement_priority, p_sport smallint, p_pinned boolean)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me public.staff := private.my_staff();
  new_id uuid;
begin
  if me.role is null or me.role not in ('organiser', 'coordinator') then
    raise exception 'only organisers and coordinators can post announcements' using errcode = '42501';
  end if;
  if me.role = 'coordinator' and p_sport is distinct from me.sport_id then
    raise exception 'coordinators post announcements for their own sport' using errcode = '42501';
  end if;

  insert into public.announcements (edition_id, title, body, priority, sport_id, pinned, created_by)
  values ((select id from public.editions where is_current), p_title, p_body, p_priority, p_sport, p_pinned, me.user_id)
  returning id into new_id;

  perform realtime.send(jsonb_build_object('id', new_id), 'changed', 'announcements', false);
  return new_id;
end;
$$;

create function public.update_announcement(p_id uuid, p_pinned boolean, p_delete boolean default false)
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
  else
    update public.announcements set pinned = p_pinned where id = p_id;
  end if;
  perform realtime.send(jsonb_build_object('id', p_id), 'changed', 'announcements', false);
end;
$$;

create function public.set_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_organiser() then
    raise exception 'only organisers can change settings' using errcode = '42501';
  end if;
  update public.settings set value = p_value where key = p_key;
  if not found then
    raise exception 'unknown setting %', p_key;
  end if;
  perform private.broadcast_standings();
end;
$$;

-- Sets the points for a place; null points removes the place from the table.
create function public.set_points_rule(p_place smallint, p_points smallint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ed smallint := (select id from public.editions where is_current);
begin
  if not private.is_organiser() then
    raise exception 'only organisers can change the points table' using errcode = '42501';
  end if;
  if p_points is null then
    delete from public.points_rules where edition_id = ed and place = p_place;
  else
    insert into public.points_rules (edition_id, place, points) values (ed, p_place, p_points)
    on conflict (edition_id, place) do update set points = excluded.points;
  end if;
  perform private.broadcast_standings();
end;
$$;

-- ---------------------------------------------------------------- permissions

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.public_names() to anon, authenticated;
grant execute on function private.staff_can_see_school(uuid) to authenticated;
grant execute on function private.is_organiser() to authenticated;

revoke execute on function public.update_score(uuid, integer, jsonb, text, text) from public, anon;
revoke execute on function public.set_match_status(uuid, integer, public.match_status, text) from public, anon;
revoke execute on function public.undo_last_score(uuid, integer) from public, anon;
revoke execute on function public.finalize_match(uuid, integer, jsonb) from public, anon;
revoke execute on function public.reopen_match(uuid, integer, text) from public, anon;
revoke execute on function public.reschedule_match(uuid, integer, timestamptz, smallint, public.match_status) from public, anon;
revoke execute on function public.post_announcement(text, text, public.announcement_priority, smallint, boolean) from public, anon;
revoke execute on function public.update_announcement(uuid, boolean, boolean) from public, anon;
revoke execute on function public.set_setting(text, jsonb) from public, anon;
revoke execute on function public.set_points_rule(smallint, smallint) from public, anon;

grant execute on function public.update_score(uuid, integer, jsonb, text, text) to authenticated;
grant execute on function public.set_match_status(uuid, integer, public.match_status, text) to authenticated;
grant execute on function public.undo_last_score(uuid, integer) to authenticated;
grant execute on function public.finalize_match(uuid, integer, jsonb) to authenticated;
grant execute on function public.reopen_match(uuid, integer, text) to authenticated;
grant execute on function public.reschedule_match(uuid, integer, timestamptz, smallint, public.match_status) to authenticated;
grant execute on function public.post_announcement(text, text, public.announcement_priority, smallint, boolean) to authenticated;
grant execute on function public.update_announcement(uuid, boolean, boolean) to authenticated;
grant execute on function public.set_setting(text, jsonb) to authenticated;
grant execute on function public.set_points_rule(smallint, smallint) to authenticated;
