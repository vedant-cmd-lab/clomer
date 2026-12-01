-- Storage deletes look the object up first, so organisers also need to read the gallery bucket's rows.
create policy "organisers read gallery objects" on storage.objects for select to authenticated
  using (bucket_id = 'gallery' and private.is_organiser());
