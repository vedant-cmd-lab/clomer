-- Daily recaps, gallery, and the season archive. (The records board needs no tables: current records
-- are worked out from recorded results; archived editions keep theirs in edition_records.)

-- ------------------------------------------------------------ editions: live or archived
alter table public.editions
  add column status text not null default 'live' check (status in ('live', 'archived')),
  add column is_sample boolean not null default false,  -- invented editions shown only to demonstrate the archive
  add column archived_at timestamptz,
  add column note text;

alter table public.admin_log drop constraint admin_log_entity_check;
alter table public.admin_log add constraint admin_log_entity_check
  check (entity in ('announcement', 'setting', 'points_rule', 'player_of_day', 'recap', 'photo', 'edition'));

-- Once the current edition is archived, nothing about its matches can change.
create or replace function private.edition_open()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.editions where is_current and status = 'live') $$;

create or replace function private.can_score(p_match uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.edition_open() and exists (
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

create or replace function private.can_manage(p_match uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.edition_open() and exists (
    select 1
    from public.staff st
    join public.matches m on m.id = p_match
    join public.categories c on c.id = m.category_id
    where st.user_id = (select auth.uid())
      and (st.role = 'organiser' or (st.role = 'coordinator' and st.sport_id = c.sport_id))
  )
$$;

-- ------------------------------------------------------------ archive snapshots
-- Final standings and records of an archived edition, copied when it is frozen, so they stay as they
-- were even if schools or athletes change later.
create table public.edition_standings (
  edition_id smallint not null references public.editions (id) on delete cascade,
  rank smallint not null,
  school_id uuid references public.schools (id) on delete set null,
  school_name text not null,
  school_short text not null,
  school_city text not null,
  school_colour text not null,
  points integer not null,
  golds integer not null,
  silvers integer not null,
  bronzes integer not null,
  primary key (edition_id, school_name)
);
alter table public.edition_standings enable row level security;
create policy "public read" on public.edition_standings for select to anon, authenticated using (true);

create table public.edition_records (
  id bigint generated always as identity primary key,
  edition_id smallint not null references public.editions (id) on delete cascade,
  kind text not null check (kind in ('mark', 'team_score')),
  sport_slug text not null,
  event text not null,            -- "100m, girls", "50m freestyle, boys", "football, boys"
  format text not null,           -- time | distance | goals | points | runs_wickets | sets
  value integer not null,         -- ms, cm, goals, points, runs
  athlete_name text,              -- marks only; shown only when public names are on
  school_id uuid references public.schools (id) on delete set null,
  school_name text not null,
  school_short text not null,
  school_colour text not null,
  match_label text not null,
  match_id uuid references public.matches (id) on delete set null,
  set_on date not null,
  unique (edition_id, kind, sport_slug, event)
);
alter table public.edition_records enable row level security;
create policy "organisers read" on public.edition_records for select to authenticated using (private.is_organiser());

-- The public read archived records through this view, which hides athletes' names when public
-- names are off (the same rule the athletes table applies to current athletes).
create view public.archived_records as
select id, edition_id, kind, sport_slug, event, format, value,
       case when private.public_names() then athlete_name end as athlete_name,
       school_id, school_name, school_short, school_colour, match_label, match_id, set_on
from public.edition_records;
grant select on public.archived_records to anon, authenticated;

-- Freezes the current edition: final standings and records are copied into the archive and the
-- edition becomes read-only. Organisers only; they type the edition's slug to confirm.
create function public.archive_current_edition(p_confirm text, p_allow_unfinished boolean)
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

-- ------------------------------------------------------------ daily recaps
create table public.recaps (
  edition_id smallint not null references public.editions (id) on delete cascade,
  day smallint not null check (day between 1 and 4),
  title text not null,
  body text not null,
  facts jsonb not null default '{}'::jsonb,    -- the results the recap was written from
  source text not null check (source in ('template', 'ai', 'edited')),
  model text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  generated_at timestamptz not null default now(),
  published_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (edition_id, day)
);
alter table public.recaps enable row level security;
create policy "published read" on public.recaps for select to anon, authenticated using (status = 'published');
create policy "organisers read" on public.recaps for select to authenticated using (private.is_organiser());

create function public.save_recap(p_day smallint, p_title text, p_body text, p_facts jsonb, p_source text, p_model text, p_publish boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ed smallint := (select id from public.editions where is_current);
  old public.recaps;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can edit recaps' using errcode = '42501';
  end if;
  if coalesce(trim(p_title), '') = '' or coalesce(trim(p_body), '') = '' then
    raise exception 'a recap needs a title and some text';
  end if;
  select * into old from public.recaps where edition_id = ed and day = p_day;
  insert into public.recaps (edition_id, day, title, body, facts, source, model, status, published_at, updated_by, updated_at)
  values (ed, p_day, trim(p_title), trim(p_body), coalesce(p_facts, '{}'::jsonb), p_source, p_model,
          case when p_publish then 'published' else 'draft' end,
          case when p_publish then now() end, (select auth.uid()), now())
  on conflict (edition_id, day) do update set
    title = excluded.title, body = excluded.body,
    facts = case when p_facts is null then public.recaps.facts else excluded.facts end,
    source = excluded.source, model = excluded.model, status = excluded.status,
    published_at = case when p_publish then coalesce(public.recaps.published_at, now()) end,
    updated_by = excluded.updated_by, updated_at = now();

  perform private.admin_audit(
    case when p_publish and coalesce(old.status, '') <> 'published' then 'recap published'
         when not p_publish and old.status = 'published' then 'recap unpublished'
         else 'recap saved' end,
    'recap', p_day::text, null, 'Day ' || p_day || ': ' || trim(p_title),
    case when old.day is null then null else jsonb_build_object('title', old.title, 'status', old.status, 'source', old.source, 'words', array_length(regexp_split_to_array(trim(old.body), '\s+'), 1)) end,
    jsonb_build_object('title', trim(p_title), 'status', case when p_publish then 'published' else 'draft' end, 'source', p_source, 'words', array_length(regexp_split_to_array(trim(p_body), '\s+'), 1)));
  perform realtime.send(jsonb_build_object('day', p_day), 'changed', 'announcements', false);
end;
$$;

-- ------------------------------------------------------------ gallery
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  edition_id smallint not null references public.editions (id) on delete cascade,
  day smallint check (day between 1 and 4),
  sport_id smallint references public.sports (id),
  url text not null,
  storage_path text,              -- set for uploads, so removing the photo also removes the file
  caption text not null,
  alt text not null,
  credit text,
  is_placeholder boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index photos_edition_idx on public.photos (edition_id, day, sport_id);
alter table public.photos enable row level security;
create policy "public read" on public.photos for select to anon, authenticated using (true);

create function public.add_photo(p_url text, p_storage_path text, p_caption text, p_alt text, p_credit text, p_day smallint, p_sport smallint, p_no_identifiable_students boolean)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can add photos' using errcode = '42501';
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

create function public.remove_photo(p_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  p public.photos;
begin
  if not private.is_organiser() then
    raise exception 'only organisers can remove photos' using errcode = '42501';
  end if;
  delete from public.photos where id = p_id returning * into p;
  if not found then
    raise exception 'photo not found';
  end if;
  perform private.admin_audit('photo removed', 'photo', p_id::text, p.sport_id, p.caption, jsonb_build_object('day', p.day, 'url', p.url), null);
  return p.storage_path;
end;
$$;

-- Uploaded photos live in a public storage bucket; only organisers can add or remove files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery', 'gallery', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "organisers upload gallery photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and private.is_organiser());
create policy "organisers remove gallery photos" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and private.is_organiser());

-- ------------------------------------------------------------ permissions
revoke all on function private.edition_open() from public, anon, authenticated;
revoke execute on function public.archive_current_edition(text, boolean) from public, anon;
revoke execute on function public.save_recap(smallint, text, text, jsonb, text, text, boolean) from public, anon;
revoke execute on function public.add_photo(text, text, text, text, text, smallint, smallint, boolean) from public, anon;
revoke execute on function public.remove_photo(uuid) from public, anon;
grant execute on function public.archive_current_edition(text, boolean) to authenticated;
grant execute on function public.save_recap(smallint, text, text, jsonb, text, text, boolean) to authenticated;
grant execute on function public.add_photo(text, text, text, text, text, smallint, smallint, boolean) to authenticated;
grant execute on function public.remove_photo(uuid) to authenticated;
