-- Limits for the public demo: the one-click demo accounts (@demo.ssl27.example) can't upload gallery
-- photos or freeze the edition. Checked in the database, not only hidden in the app, because a signed-in
-- session's token could otherwise call these directly.

create function private.is_demo_account()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select email like '%@demo.ssl27.example' from auth.users where id = (select auth.uid())), false) $$;
revoke all on function private.is_demo_account() from public, anon;
grant execute on function private.is_demo_account() to authenticated;

create or replace function public.archive_current_edition(p_confirm text, p_allow_unfinished boolean)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  ed public.editions;
  unfinished integer;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can archive the edition' using errcode = '42501';
  end if;
  if private.is_demo_account() then
    raise exception 'demo accounts cannot freeze the edition' using errcode = '42501';
  end if;
  select * into ed from public.editions where is_current;
  if ed.status = 'archived' then
    raise exception 'this edition is already archived';
  end if;
  if p_confirm is distinct from ed.slug then
    raise exception 'type % to confirm', ed.slug;
  end if;
  select count(*) into unfinished from public.matches where edition_id = ed.id and status not in ('final', 'cancelled');
  if unfinished > 0 and not coalesce(p_allow_unfinished, false) then
    raise exception '% matches are not finished; tick the box to archive anyway', unfinished;
  end if;

  delete from public.edition_standings where edition_id = ed.id;
  insert into public.edition_standings (edition_id, rank, school_id, school_name, school_short, school_city, school_colour, points, golds, silvers, bronzes)
  select ed.id,
         rank() over (order by st.points desc, st.firsts desc, st.seconds desc, st.thirds desc),
         s.id, s.name, s.short_name, s.city, s.colour, st.points, st.firsts, st.seconds, st.thirds
    from public.school_standings st join public.schools s on s.id = st.school_id;

  delete from public.edition_records where edition_id = ed.id;
  -- best time or distance per event
  insert into public.edition_records (edition_id, kind, sport_slug, event, format, value, athlete_name, school_id, school_name, school_short, school_colour, match_label, match_id, set_on)
  select distinct on (c.id) ed.id, 'mark', sp.slug, coalesce(c.event || ', ', '') || c.gender, c.format::text,
         coalesce((ms.score ->> 'time_ms')::int, (ms.score ->> 'cm')::int),
         a.display_name, s.id, s.name, s.short_name, s.colour, m.label, m.id, (m.scheduled_at at time zone 'Asia/Kolkata')::date
    from public.match_sides ms
    join public.matches m on m.id = ms.match_id and m.status = 'final' and m.edition_id = ed.id
    join public.categories c on c.id = m.category_id and c.format in ('time', 'distance')
    join public.sports sp on sp.id = c.sport_id
    join public.schools s on s.id = ms.school_id
    left join public.athletes a on a.id = ms.athlete_id
   where coalesce(ms.score ->> 'time_ms', ms.score ->> 'cm') is not null
   order by c.id, case when c.format = 'time' then (ms.score ->> 'time_ms')::int else -(ms.score ->> 'cm')::int end;
  -- highest team score per sport and gender
  insert into public.edition_records (edition_id, kind, sport_slug, event, format, value, school_id, school_name, school_short, school_colour, match_label, match_id, set_on)
  select distinct on (sp.id, c.gender) ed.id, 'team_score', sp.slug, sp.name || ', ' || c.gender, c.format::text,
         case c.format when 'goals' then (ms.score ->> 'goals')::int when 'points' then (ms.score ->> 'points')::int
                       when 'runs_wickets' then (ms.score ->> 'runs')::int
                       else (select coalesce(sum(x::int), 0) from jsonb_array_elements_text(ms.score -> 'sets') x) end,
         s.id, s.name, s.short_name, s.colour, m.label, m.id, (m.scheduled_at at time zone 'Asia/Kolkata')::date
    from public.match_sides ms
    join public.matches m on m.id = ms.match_id and m.status = 'final' and m.edition_id = ed.id
    join public.categories c on c.id = m.category_id
    join public.sports sp on sp.id = c.sport_id and sp.team
    join public.schools s on s.id = ms.school_id
   order by sp.id, c.gender,
         case c.format when 'goals' then (ms.score ->> 'goals')::int when 'points' then (ms.score ->> 'points')::int
                       when 'runs_wickets' then (ms.score ->> 'runs')::int
                       else (select coalesce(sum(x::int), 0) from jsonb_array_elements_text(ms.score -> 'sets') x) end desc nulls last;

  update public.editions set status = 'archived', archived_at = now() where id = ed.id;
  perform private.admin_audit('edition archived', 'edition', ed.slug, null, ed.name,
    jsonb_build_object('status', 'live'), jsonb_build_object('status', 'archived', 'unfinished_matches', unfinished));
  perform private.broadcast_standings();
  return unfinished;
end;
$$;

create or replace function public.add_photo(p_url text, p_storage_path text, p_caption text, p_alt text, p_credit text, p_day smallint, p_sport smallint, p_no_identifiable_students boolean)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can add photos' using errcode = '42501';
  end if;
  if private.is_demo_account() then
    raise exception 'demo accounts cannot upload photos' using errcode = '42501';
  end if;
  if not coalesce(p_no_identifiable_students, false) then
    raise exception 'confirm that no student can be identified in the photo, or that consent is on file';
  end if;
  if coalesce(trim(p_caption), '') = '' or coalesce(trim(p_alt), '') = '' then
    raise exception 'add a caption and a description of the photo';
  end if;
  insert into public.photos (edition_id, day, sport_id, url, storage_path, caption, alt, credit, created_by)
  values ((select id from public.editions where is_current), p_day, p_sport, p_url, p_storage_path, trim(p_caption), trim(p_alt), nullif(trim(coalesce(p_credit, '')), ''), (select auth.uid()))
  returning id into new_id;
  perform private.admin_audit('photo added', 'photo', new_id::text, p_sport, trim(p_caption), null, jsonb_build_object('day', p_day, 'url', p_url));
  return new_id;
end;
$$;

drop policy "organisers upload gallery photos" on storage.objects;
create policy "organisers upload gallery photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and private.is_organiser() and not private.is_demo_account());
