-- Issue #45: bind resource document metadata to a real object in the same school bucket.
create or replace function resources.validate_document_storage_object()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_object storage.objects%rowtype;
  v_folder text;
  v_actual_mime text;
  v_actual_size bigint;
  v_path_changed boolean;
begin
  v_path_changed := tg_op = 'INSERT' or new.storage_path is distinct from old.storage_path;
  if tg_op = 'INSERT' and new.storage_path is null then
    raise exception 'A resource document must reference an uploaded file' using errcode = '22023';
  end if;
  if not v_path_changed then
    return new;
  end if;
  if new.storage_path is null then
    raise exception 'A resource document storage path cannot be cleared' using errcode = '22023';
  end if;

  if new.storage_path !~ ('^' || new.school_id::text || '/(root|[0-9a-fA-F-]{36})/[^/]+$') then
    raise exception 'Resource storage path must be inside this school folder' using errcode = '22023';
  end if;

  v_folder := split_part(new.storage_path, '/', 2);
  if v_folder <> 'root' and not exists (
    select 1 from resources.folders f
    where f.school_id = new.school_id and f.id = v_folder::uuid
  ) then
    raise exception 'Resource folder does not belong to this school' using errcode = '23503';
  end if;

  select o.* into v_object
  from storage.objects o
  where o.bucket_id = 'school-resources'
    and o.name = new.storage_path
  for share;

  if not found then
    raise exception 'Uploaded resource object was not found in the school-resources bucket' using errcode = 'P0002';
  end if;

  if auth.uid() is not null and v_object.owner_id is not null
    and v_object.owner_id <> auth.uid()::text then
    raise exception 'Resource object must be uploaded by the current user' using errcode = '42501';
  end if;

  v_actual_mime := lower(coalesce(v_object.metadata->>'mimetype', ''));
  v_actual_size := nullif(v_object.metadata->>'size', '')::bigint;
  if v_actual_mime = '' or v_actual_size is null then
    raise exception 'Uploaded resource object is missing MIME type or size metadata' using errcode = '22023';
  end if;
  if new.mime_type is not null and lower(new.mime_type) <> v_actual_mime then
    raise exception 'Resource MIME type does not match the uploaded object' using errcode = '22023';
  end if;
  if new.file_size is not null and new.file_size <> v_actual_size then
    raise exception 'Resource file size does not match the uploaded object' using errcode = '22023';
  end if;

  new.mime_type := v_actual_mime;
  new.file_size := v_actual_size;
  return new;
end
$function$;

drop trigger if exists resources_documents_storage_object on resources.documents;
create trigger resources_documents_storage_object
before insert or update of storage_path, mime_type, file_size
on resources.documents
for each row
execute function resources.validate_document_storage_object();

drop trigger if exists resources_document_versions_storage_object on resources.document_versions;
create trigger resources_document_versions_storage_object
before insert or update of storage_path, mime_type, file_size
on resources.document_versions
for each row
execute function resources.validate_document_storage_object();

revoke all on function resources.validate_document_storage_object() from public, anon, authenticated;
