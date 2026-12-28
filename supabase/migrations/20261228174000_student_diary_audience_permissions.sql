-- Split student and parent diary audiences so one audience cannot read the other.
begin;

insert into identity.permissions(permission_key, description) values
  ('students.diary.student.view', 'Read diary entries published to students'),
  ('students.diary.parent.view', 'Read diary entries published to parents and guardians')
on conflict (permission_key) do update set description = excluded.description;

-- Existing default roles are updated in place; custom roles can be assigned either permission explicitly.
delete from identity.role_permissions rp
using identity.roles r, identity.permissions p
where rp.role_id = r.id
  and rp.permission_id = p.id
  and r.name in ('Student', 'Parent/Guardian')
  and p.permission_key = 'students.diary.view';

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p
  on p.permission_key = case r.name
    when 'Student' then 'students.diary.student.view'
    when 'Parent/Guardian' then 'students.diary.parent.view'
  end
where r.name in ('Student', 'Parent/Guardian')
on conflict do nothing;

-- New school bootstrap creates the same audience-specific defaults.
create or replace function private.seed_student_diary_audience_permission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_permission_key text;
begin
  v_permission_key := case new.name
    when 'Student' then 'students.diary.student.view'
    when 'Parent/Guardian' then 'students.diary.parent.view'
    else null
  end;
  if v_permission_key is not null and new.school_id is not null then
    insert into identity.role_permissions(role_id, permission_id)
    select new.id, p.id
    from identity.permissions p
    where p.permission_key = v_permission_key
    on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.seed_student_diary_audience_permission() from public, anon, authenticated;
drop trigger if exists seed_student_diary_audience_permission on identity.roles;
create trigger seed_student_diary_audience_permission
after insert on identity.roles
for each row execute function private.seed_student_diary_audience_permission();

drop policy if exists student_diary_entries_select on people.student_diary_entries;
create policy student_diary_entries_select on people.student_diary_entries
for select to authenticated
using (
  (visibility = 'staff' and private.has_school_permission(school_id, 'students.view'))
  or (
    visibility = 'student'
    and (
      private.has_school_permission(school_id, 'students.view')
      or private.has_school_permission(school_id, 'students.diary.student.view')
      or private.has_school_permission(school_id, 'students.diary.view')
    )
  )
  or (
    visibility = 'parent'
    and (
      private.has_school_permission(school_id, 'students.view')
      or private.has_school_permission(school_id, 'students.diary.parent.view')
      or private.has_school_permission(school_id, 'students.diary.view')
    )
  )
);

commit;
