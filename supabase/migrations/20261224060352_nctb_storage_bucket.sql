insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nctb-books', 'nctb-books', true, 52428800, array['application/pdf'])
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public can list NCTB PDF files"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'nctb-books');
