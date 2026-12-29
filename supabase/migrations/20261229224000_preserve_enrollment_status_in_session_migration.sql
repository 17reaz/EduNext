-- Issue #262: preserve source enrollment status when copying a session.
create or replace function academics.migrate_student_enrollments(
 p_school_id uuid, p_from_session_id uuid, p_to_session_id uuid
) returns integer
language plpgsql
security invoker
set search_path = academics, people, private, pg_temp
as $$
declare inserted_count integer;
begin
 if auth.uid() is null or not private.is_school_member(p_school_id) then
  raise exception 'Not authorized for this school';
 end if;
 if p_from_session_id = p_to_session_id then
  raise exception 'Source and target sessions must be different';
 end if;
 if not exists (select 1 from academics.academic_sessions where school_id=p_school_id and id=p_from_session_id) or
    not exists (select 1 from academics.academic_sessions where school_id=p_school_id and id=p_to_session_id) then
  raise exception 'Both academic sessions must belong to this school';
 end if;
 insert into people.student_enrollments(school_id,student_id,session_id,class_id,section_id,roll_number,enrollment_status)
 select e.school_id,e.student_id,p_to_session_id,e.class_id,e.section_id,e.roll_number,coalesce(e.enrollment_status,'active')
 from people.student_enrollments e
 where e.school_id=p_school_id and e.session_id=p_from_session_id
 on conflict (school_id,student_id,session_id) do nothing;
 get diagnostics inserted_count = row_count;
 insert into academics.session_migration_logs(school_id,from_session_id,to_session_id,migrated_count,details)
 values(p_school_id,p_from_session_id,p_to_session_id,inserted_count,
 jsonb_build_object('operation','copy_enrollments','source_session_id',p_from_session_id,'target_session_id',p_to_session_id,'enrollment_status_policy','preserve_source_status'));
 return inserted_count;
end;
$$;

revoke all on function academics.migrate_student_enrollments(uuid,uuid,uuid) from public, anon;
grant execute on function academics.migrate_student_enrollments(uuid,uuid,uuid) to authenticated;
