-- Read-only, school-scoped staff directory for Admin Service assignment and approvals.
begin;
create or replace function public.get_admin_service_staff(p_school_id uuid)
returns table(user_id uuid,full_name text,employee_code text,designation text)
language plpgsql stable security definer set search_path=''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.has_school_table_permission(p_school_id,'admin_service','requests','view') then
    raise exception 'You do not have permission to view Admin Service staff';
  end if;
  return query
    select s.user_id,s.full_name,s.employee_code,s.designation
    from people.staff s
    where s.school_id=p_school_id and s.status='active' and s.user_id is not null
    order by s.full_name;
end;
$$;
revoke all on function public.get_admin_service_staff(uuid) from public,anon;
grant execute on function public.get_admin_service_staff(uuid) to authenticated;
commit;
