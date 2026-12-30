-- Fixes #437, #439 and #440.

-- Keep the billing student lookup tenant-scoped and fetchable in stable pages.
drop function if exists finance.list_billing_students(uuid);
create or replace function finance.list_billing_students(
  p_school_id uuid,
  p_limit integer default 500,
  p_offset integer default 0
)
returns table(id uuid,student_code text,first_name text,last_name text,status text)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not (
    private.has_school_permission(p_school_id,'accounts.manage.manage')
    or private.has_school_permission(p_school_id,'accounts.group_invoices.view')
    or private.has_school_permission(p_school_id,'accounts.fee_concessions.view')
  ) then
    raise exception 'Billing student lookup permission required' using errcode='42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'Page size must be between 1 and 500' using errcode='22023';
  end if;
  if p_offset is null or p_offset < 0 or p_offset > 10000000 then
    raise exception 'Invalid student lookup offset' using errcode='22023';
  end if;
  return query
    select s.id,s.student_code,s.first_name,s.last_name,s.status
    from people.students s
    where s.school_id=p_school_id
    order by lower(s.first_name),lower(coalesce(s.last_name,'')),s.id
    limit p_limit offset p_offset;
end $$;
revoke all on function finance.list_billing_students(uuid,integer,integer) from public,anon;
grant execute on function finance.list_billing_students(uuid,integer,integer) to authenticated;

-- Default Teachers receive the directory-level permission corresponding to their
-- seeded Records page. Student and Parent/Guardian roles retain records-only access.
insert into identity.role_permissions(role_id,permission_id)
select r.id,directory_permission.id
from identity.roles r
join identity.permissions records_permission on records_permission.permission_key='students.records.view'
join identity.role_permissions records_grant on records_grant.role_id=r.id and records_grant.permission_id=records_permission.id
join identity.permissions directory_permission on directory_permission.permission_key='students.view'
where r.name='Teacher' and r.school_id is not null
on conflict do nothing;
