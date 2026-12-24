create or replace function public.set_school_student_photo(p_school_id uuid,p_student_id uuid,p_photo_path text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.update') then
    raise exception 'You do not have permission to update student photos';
  end if;
  if p_photo_path not like p_school_id::text||'/'||p_student_id::text||'/profile/%' then
    raise exception 'Invalid student photo path';
  end if;
  update people.students set photo_path=p_photo_path where school_id=p_school_id and id=p_student_id;
  if not found then raise exception 'Student not found'; end if;
end;
$$;
revoke all on function public.set_school_student_photo(uuid,uuid,text) from public,anon;
grant execute on function public.set_school_student_photo(uuid,uuid,text) to authenticated;
