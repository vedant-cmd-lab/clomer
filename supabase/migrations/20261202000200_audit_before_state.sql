-- Audit fixes:
-- * A reschedule can be a match's first logged change, so there is no earlier entry to compare with.
--   It now stores the state before the change itself (score_events.before); the audit view uses
--   that when present and the previous entry otherwise.
-- * Schedule-change announcements were logged as "Schedule change: Schedule change: ...".

alter table public.score_events add column before jsonb;

create or replace view public.match_audit with (security_invoker = true) as
select
  e.id,
  e.created_at as at,
  e.match_id,
  c.sport_id,
  e.kind,
  e.note,
  e.created_by as actor,
  st.display_name as actor_name,
  coalesce(e.before, lag(e.snapshot) over (partition by e.match_id order by e.id)) as before,
  e.snapshot as after,
  e.reverted_at
from public.score_events e
join public.matches m on m.id = e.match_id
join public.categories c on c.id = m.category_id
left join public.staff st on st.user_id = e.created_by;
revoke select on public.match_audit from anon;

create or replace function public.reschedule_match(
  p_match uuid, p_version integer, p_at timestamptz, p_court smallint, p_status public.match_status,
  p_notice_title text default null, p_notice_body text default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  m public.matches;
  ev jsonb;
  was jsonb;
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

  was := private.snapshot(p_match);
  update public.matches
     set scheduled_at = p_at, court_id = p_court, status = p_status, version = version + 1, updated_at = now()
   where id = p_match;

  ev := private.log_event(p_match, 'reschedule', nullif(trim(coalesce(p_notice_body, '')), ''));
  update public.score_events set before = was where id = (ev ->> 'id')::bigint;
  perform private.broadcast_match(p_match, ev);

  if nullif(trim(coalesce(p_notice_body, '')), '') is not null then
    perform private.insert_announcement(
      coalesce(nullif(trim(p_notice_title), ''), 'Schedule change'), trim(p_notice_body), 'important',
      private.match_sport(p_match), false, null);
  end if;
  return m.version + 1;
end;
$$;
