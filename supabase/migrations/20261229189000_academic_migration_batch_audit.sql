-- Issue #74: retain exact affected enrollment/student IDs for migration reconciliation.
alter table academics.session_migration_logs
  add column if not exists batch_id uuid,
  add column if not exists affected_enrollments jsonb not null default '[]'::jsonb;

create unique index if not exists session_migration_logs_school_batch_uidx
  on academics.session_migration_logs (school_id, batch_id)
  where batch_id is not null;

create or replace function academics.migrate_student_enrollments(
  p_school_id uuid,
  p_from_session_id uuid,
  p_to_session_id uuid
) returns integer
language plpgsql
security invoker
set search_path = academics, people, private, pg_temp
as $function$
declare
  inserted_count integer := 0;
  v_batch_id uuid := gen_random_uuid();
  v_affected_enrollments jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized for this school' using errcode = '42501';
  end if;
  if p_from_session_id = p_to_session_id then
    raise exception 'Source and target sessions must be different' using errcode = '22023';
  end if;
  if not exists (select 1 from academics.academic_sessions where school_id = p_school_id and id = p_from_session_id)
    or not exists (select 1 from academics.academic_sessions where school_id = p_school_id and id = p_to_session_id) then
    raise exception 'Both academic sessions must belong to this school' using errcode = '22023';
  end if;

  with inserted_rows as (
    insert into people.student_enrollments(
      school_id, student_id, session_id, class_id, section_id, roll_number, enrollment_status
    )
    select e.school_id, e.student_id, p_to_session_id, e.class_id, e.section_id, e.roll_number, 'active'
    from people.student_enrollments e
    where e.school_id = p_school_id and e.session_id = p_from_session_id
    on conflict (school_id, student_id, session_id) do nothing
    returning id, student_id
  )
  select count(*)::integer,
    coalesce(
      jsonb_agg(jsonb_build_object('enrollment_id', id, 'student_id', student_id) order by student_id),
      '[]'::jsonb
    )
  into inserted_count, v_affected_enrollments
  from inserted_rows;

  insert into academics.session_migration_logs(
    school_id, from_session_id, to_session_id, migrated_count, batch_id, affected_enrollments, details
  ) values (
    p_school_id, p_from_session_id, p_to_session_id, inserted_count, v_batch_id, v_affected_enrollments,
    jsonb_build_object(
      'operation', 'copy_enrollments',
      'batch_id', v_batch_id,
      'source_session_id', p_from_session_id,
      'target_session_id', p_to_session_id,
      'affected_enrollments', v_affected_enrollments
    )
  );

  return inserted_count;
end
$function$;

create or replace function academics.get_session_migration_batch(
  p_school_id uuid,
  p_batch_id uuid
) returns table(
  batch_id uuid,
  from_session_id uuid,
  to_session_id uuid,
  migrated_count integer,
  affected_enrollments jsonb,
  details jsonb,
  created_at timestamptz
)
language plpgsql
security invoker
set search_path = academics, private, pg_temp
as $function$
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized for this school' using errcode = '42501';
  end if;
  return query
  select l.batch_id, l.from_session_id, l.to_session_id, l.migrated_count,
    l.affected_enrollments, l.details, l.created_at
  from academics.session_migration_logs l
  where l.school_id = p_school_id and l.batch_id = p_batch_id;
end
$function$;

revoke all on function academics.migrate_student_enrollments(uuid,uuid,uuid) from public, anon;
grant execute on function academics.migrate_student_enrollments(uuid,uuid,uuid) to authenticated;
revoke all on function academics.get_session_migration_batch(uuid,uuid) from public, anon;
grant execute on function academics.get_session_migration_batch(uuid,uuid) to authenticated;
