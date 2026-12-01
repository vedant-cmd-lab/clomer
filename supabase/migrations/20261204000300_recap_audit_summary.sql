-- Recap titles already start with "Day N:", so the audit summary no longer repeats it.
create or replace function public.save_recap(p_day smallint, p_title text, p_body text, p_facts jsonb, p_source text, p_model text, p_publish boolean)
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
    'recap', p_day::text, null,
    case when trim(p_title) ~* ('^day ' || p_day || '\M') then trim(p_title) else 'Day ' || p_day || ': ' || trim(p_title) end,
    case when old.day is null then null else jsonb_build_object('title', old.title, 'status', old.status, 'source', old.source, 'words', array_length(regexp_split_to_array(trim(old.body), '\s+'), 1)) end,
    jsonb_build_object('title', trim(p_title), 'status', case when p_publish then 'published' else 'draft' end, 'source', p_source, 'words', array_length(regexp_split_to_array(trim(p_body), '\s+'), 1)));
  perform realtime.send(jsonb_build_object('day', p_day), 'changed', 'announcements', false);
end;
$$;
