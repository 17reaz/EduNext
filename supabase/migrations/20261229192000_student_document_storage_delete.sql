-- Issue #78: prevent metadata-only deletes and expose the storage path only after permission checks.
drop policy if exists student_documents_member_delete on people.student_documents;

create or replace function public.get_student_document_delete_path(
  p_school_id uuid,
  p_student_id uuid,
  p_document_id uuid
) returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_path text;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to delete student documents' using errcode = '42501';
  end if;
  select storage_path into v_path
  from people.student_documents
  where school_id = p_school_id and student_id = p_student_id and id = p_document_id;
  if not found then raise exception 'Student document not found' using errcode = 'P0002'; end if;
  return v_path;
end
$function$;

revoke all on function public.get_student_document_delete_path(uuid,uuid,uuid) from public, anon;
grant execute on function public.get_student_document_delete_path(uuid,uuid,uuid) to authenticated;

create or replace function public.delete_student_document(
  p_school_id uuid,
  p_student_id uuid,
  p_document_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'students.update') then
    raise exception 'You do not have permission to delete student documents' using errcode = '42501';
  end if;
  delete from people.student_documents
  where school_id = p_school_id and student_id = p_student_id and id = p_document_id;
  if not found then raise exception 'Student document not found' using errcode = 'P0002'; end if;
end
$function$;

revoke all on function public.delete_student_document(uuid,uuid,uuid) from public, anon;
grant execute on function public.delete_student_document(uuid,uuid,uuid) to authenticated;
