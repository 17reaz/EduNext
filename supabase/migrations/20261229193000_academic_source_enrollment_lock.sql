-- Issue #80: make enrollment copy semantics explicit and lock the source snapshot.
alter table academics.session_migration_logs
  add column if not exists source_count integer not null default 0,
  add column if not exists skipped_count integer not null default 0;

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
  v_source_count integer := 0;
  v_skipped_count integer := 0;
  v_batch_id uuid := gen_random_uuid();
  v_affected_enrollments jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized for this school' using errcode = '42501';
  end if;
  if p_from_session_id = p_to_session_id then
    raise exception 'Source and target sessions must be different' using errcode = '22023';
  end if;

  perform 1
  from academics.academic_sessions
  where school_id = p_school_id and id = p_from_session_id
  for share;
  if not found then raise exception 'Source session must belong to this school' using errcode = '22023'; end if;

  perform 1
  from academics.academic_sessions
  where school_id = p_school_id and id = p_to_session_id
  for share;
  if not found then raise exception 'Target session must belong to this school' using errcode = '22023'; end if;

  -- This is intentionally a COPY operation: source enrollments stay active.
  -- FOR UPDATE locks the source snapshot so concurrent edits cannot race the copy.
  with source_rows as materialized (
    select e.school_id, e.student_id, e.class_id, e.section_id, e.roll_number
    from people.student_enrollments e
    where e.school_id = p_school_id and e.session_id = p_from_session_id
    for update
  ),
  inserted_rows as (
    insert into people.student_enrollments(
      school_id, student_id, session_id, class_id, section_id, roll_number, enrollment_status
    )
    select source.school_id, source.student_id, p_to_session_id,
      source.class_id, source.section_id, source.roll_number, 'active'
    from source_rows source
    on conflict (school_id, student_id, session_id) do nothing
    returning id, student_id
  ),
  inserted_summary as (
    select count(*)::integer as inserted_count,
      coalesce(jsonb_agg(jsonb_build_object('enrollment_id', id, 'student_id', student_id) order by student_id), '[]'::jsonb) as affected
    from inserted_rows
  ),
  source_summary as (
    select count(*)::integer as source_count from source_rows
  )
  select source_summary.source_count, inserted_summary.inserted_count, inserted_summary.affected
  into v_source_count, inserted_count, v_affected_enrollments
  from source_summary cross join inserted_summary;

  v_skipped_count := greatest(v_source_count - inserted_count, 0);

  insert into academics.session_migration_logs(
    school_id, from_session_id, to_session_id, migrated_count,
    batch_id, affected_enrollments, source_count, skipped_count, details
  ) values (
    p_school_id, p_from_session_id, p_to_session_id, inserted_count,
    v_batch_id, v_affected_enrollments, v_source_count, v_skipped_count,
    jsonb_build_object(
      'operation', 'copy_enrollments',
      'source_active_preserved', true,
      'batch_id', v_batch_id,
      'source_session_id', p_from_session_id,
      'target_session_id', p_to_session_id,
      'source_count', v_source_count,
      'migrated_count', inserted_count,
      'skipped_count', v_skipped_count,
      'affected_enrollments', v_affected_enrollments
    )
  );

  return inserted_count;
end
$function$;

drop function if exists academics.get_session_migration_batch(uuid, uuid);
create function academics.get_session_migration_batch(
  p_school_id uuid,
  p_batch_id uuid
) returns table(
  batch_id uuid,
  from_session_id uuid,
  to_session_id uuid,
  source_count integer,
  migrated_count integer,
  skipped_count integer,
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
  select l.batch_id, l.from_session_id, l.to_session_id, l.source_count,
    l.migrated_count, l.skipped_count, l.affected_enrollments, l.details, l.created_at
  from academics.session_migration_logs l
  where l.school_id = p_school_id and l.batch_id = p_batch_id;
end
$function$;

revoke all on function academics.migrate_student_enrollments(uuid,uuid,uuid) from public, anon;
grant execute on function academics.migrate_student_enrollments(uuid,uuid,uuid) to authenticated;
revoke all on function academics.get_session_migration_batch(uuid,uuid) from public, anon;
grant execute on function academics.get_session_migration_batch(uuid,uuid) to authenticated;
