-- Batch #226-#236: academic planning, exam integrity, migration audit
-- and server-enforced school storage quotas.

-- #226: syllabus unit dates must remain inside their referenced academic session.
create or replace function academics.guard_syllabus_unit_session_dates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_start date;
  v_end date;
begin
  select s.start_date, s.end_date into v_start, v_end
  from academics.academic_sessions s
  where s.school_id = new.school_id and s.id = new.session_id;
  if not found then
    raise exception 'Academic session does not belong to this school' using errcode = '23503';
  end if;
  if (v_start is not null and new.planned_start is not null and new.planned_start < v_start)
    or (v_end is not null and new.planned_end is not null and new.planned_end > v_end) then
    raise exception 'Syllabus unit dates must fall within the selected academic session' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists syllabus_unit_session_date_guard on academics.syllabus_units;
create trigger syllabus_unit_session_date_guard
before insert or update of school_id, session_id, planned_start, planned_end
on academics.syllabus_units
for each row execute function academics.guard_syllabus_unit_session_dates();

-- #227: normalize book titles/ISBNs and reject duplicates within a school,
-- academic session, class and subject, including concurrent inserts.
create or replace function academics.normalize_and_guard_academic_book_list()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_isbn text;
begin
  new.title := btrim(coalesce(new.title, ''));
  if char_length(new.title) not between 2 and 200 then
    raise exception 'Book title must contain 2–200 characters' using errcode = '22023';
  end if;
  new.isbn := nullif(upper(regexp_replace(btrim(coalesce(new.isbn, '')), '[^A-Za-z0-9]', '', 'g')), '');
  if new.isbn is not null and char_length(new.isbn) not in (10, 13) then
    raise exception 'ISBN must contain 10 or 13 letters/digits after normalization' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    new.school_id::text || ':' || new.session_id::text || ':' || new.class_id::text || ':' || new.subject_id::text || ':book-list', 0
  ));
  if exists (
    select 1 from academics.academic_book_lists b
    where b.school_id = new.school_id
      and b.session_id = new.session_id
      and b.class_id = new.class_id
      and b.subject_id = new.subject_id
      and b.id is distinct from new.id
      and (
        lower(btrim(b.title)) = lower(new.title)
        or (new.isbn is not null and upper(regexp_replace(btrim(coalesce(b.isbn, '')), '[^A-Za-z0-9]', '', 'g')) = new.isbn)
      )
  ) then
    raise exception 'This title or ISBN is already listed for the selected class and subject' using errcode = '23505';
  end if;
  return new;
end;
$function$;
drop trigger if exists academic_book_lists_duplicate_guard on academics.academic_book_lists;
create trigger academic_book_lists_duplicate_guard
before insert or update of school_id, session_id, class_id, subject_id, title, isbn
on academics.academic_book_lists
for each row execute function academics.normalize_and_guard_academic_book_list();

-- #228: bound and normalize curriculum framework metadata; prevent semantic
-- duplicates regardless of whitespace or letter case.
create or replace function academics.normalize_and_guard_curriculum_framework()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.name := btrim(coalesce(new.name, ''));
  new.version := nullif(btrim(coalesce(new.version, '')), '');
  new.description := nullif(btrim(coalesce(new.description, '')), '');
  if char_length(new.name) not between 2 and 120 then
    raise exception 'Framework name must contain 2–120 characters' using errcode = '22023';
  end if;
  if new.version is not null and char_length(new.version) > 40 then
    raise exception 'Framework version must not exceed 40 characters' using errcode = '22023';
  end if;
  if new.description is not null and char_length(new.description) > 2000 then
    raise exception 'Framework description must not exceed 2,000 characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    new.school_id::text || ':curriculum-framework:' || lower(new.name) || ':' || lower(coalesce(new.version, '')), 0
  ));
  if exists (
    select 1 from academics.curriculum_frameworks f
    where f.school_id = new.school_id
      and f.id is distinct from new.id
      and lower(btrim(f.name)) = lower(new.name)
      and lower(coalesce(nullif(btrim(f.version), ''), '')) = lower(coalesce(new.version, ''))
  ) then
    raise exception 'A curriculum framework with this name and version already exists in this school' using errcode = '23505';
  end if;
  return new;
end;
$function$;
drop trigger if exists curriculum_framework_metadata_guard on academics.curriculum_frameworks;
create trigger curriculum_framework_metadata_guard
before insert or update of school_id, name, version, description
on academics.curriculum_frameworks
for each row execute function academics.normalize_and_guard_curriculum_framework();

-- #229/#230: prevent room and invigilator overlap across all exams in a school.
create or replace function assessment.prevent_exam_routine_double_booking()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.room := nullif(btrim(coalesce(new.room, '')), '');
  if new.room is not null then
    if char_length(new.room) > 80 then
      raise exception 'Exam room label must not exceed 80 characters' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(
      new.school_id::text || ':exam-room:' || lower(new.room), 0
    ));
    if exists (
      select 1 from assessment.exam_routines r
      where r.school_id = new.school_id
        and r.id is distinct from new.id
        and nullif(btrim(coalesce(r.room, '')), '') is not null
        and lower(btrim(r.room)) = lower(new.room)
        and tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
    ) then
      raise exception 'This room is already booked for an overlapping exam routine' using errcode = '23P01';
    end if;
  end if;

  if new.invigilator_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(
      new.school_id::text || ':exam-invigilator:' || new.invigilator_id::text, 0
    ));
    if exists (
      select 1 from assessment.exam_routines r
      where r.school_id = new.school_id
        and r.id is distinct from new.id
        and r.invigilator_id = new.invigilator_id
        and tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
    ) then
      raise exception 'This invigilator is already assigned to an overlapping exam routine' using errcode = '23P01';
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists exam_routines_no_double_booking on assessment.exam_routines;
create trigger exam_routines_no_double_booking
before insert or update of school_id, starts_at, ends_at, room, invigilator_id
on assessment.exam_routines
for each row execute function assessment.prevent_exam_routine_double_booking();

-- #231: normalize grade labels and reject case/whitespace-equivalent duplicates.
create or replace function assessment.normalize_grade_letter()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.letter_grade := upper(btrim(coalesce(new.letter_grade, '')));
  if char_length(new.letter_grade) not between 1 and 8 then
    raise exception 'Letter grade must contain 1–8 characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.school_id::text || ':grade-letter:' || new.letter_grade, 0));
  if exists (
    select 1 from assessment.grade_scales g
    where g.school_id = new.school_id
      and g.id is distinct from new.id
      and upper(btrim(g.letter_grade)) = new.letter_grade
  ) then
    raise exception 'This letter grade already exists in the school grade scale' using errcode = '23505';
  end if;
  return new;
end;
$function$;
drop trigger if exists grade_scales_letter_normalize on assessment.grade_scales;
create trigger grade_scales_letter_normalize
before insert or update of school_id, letter_grade
on assessment.grade_scales
for each row execute function assessment.normalize_grade_letter();
alter table assessment.grade_scales
  add constraint grade_scales_letter_grade_bounds
  check (char_length(btrim(letter_grade)) between 1 and 8) not valid;

-- #232: maintain percentage-order sorting automatically and reject gaps between
-- configured bands. The existing overlap guard rejects intersecting bands.
create or replace function assessment.normalize_grade_scale_order_and_gaps()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_has_gap boolean;
begin
  with ranked as (
    select g.id, row_number() over(order by g.min_percentage, g.max_percentage, g.id)::smallint as next_order
    from assessment.grade_scales g
    where g.school_id = new.school_id
  )
  update assessment.grade_scales g
  set sort_order = ranked.next_order
  from ranked
  where g.id = ranked.id and g.sort_order is distinct from ranked.next_order;

  select exists (
    select 1 from (
      select g.min_percentage,
        lag(g.max_percentage) over(order by g.min_percentage, g.max_percentage, g.id) as previous_max
      from assessment.grade_scales g
      where g.school_id = new.school_id
    ) ordered_ranges
    where previous_max is not null and min_percentage > previous_max + 0.01
  ) into v_has_gap;
  if v_has_gap then
    raise exception 'Grade scale percentage bands must be contiguous; fill the gap between adjacent grades' using errcode = '23514';
  end if;
  return null;
end;
$function$;
drop trigger if exists grade_scales_order_and_gap_guard on assessment.grade_scales;
create trigger grade_scales_order_and_gap_guard
after insert or update of school_id, min_percentage, max_percentage
on assessment.grade_scales
for each row execute function assessment.normalize_grade_scale_order_and_gaps();

-- #234: persist source enrollment state and the exact student IDs created/skipped.
create or replace function academics.is_valid_session_migration_details(p_details jsonb, p_migrated_count integer)
returns boolean
language sql immutable strict
set search_path = ''
as $function$
  select case
    when jsonb_typeof(p_details) <> 'object' then false
    else p_details->>'operation' = 'copy_enrollments'
      and jsonb_typeof(p_details->'source_enrollments') = 'array'
      and jsonb_typeof(p_details->'created_student_ids') = 'array'
      and jsonb_typeof(p_details->'skipped_student_ids') = 'array'
      and (p_details->>'source_enrollment_count') ~ '^[0-9]+$'
      and (p_details->>'created_count') ~ '^[0-9]+$'
      and (p_details->>'skipped_count') ~ '^[0-9]+$'
      and (p_details->>'created_count')::integer = p_migrated_count
  end;
$function$;
alter table academics.session_migration_logs
  add constraint session_migration_details_audit_shape
  check (academics.is_valid_session_migration_details(details, migrated_count)) not valid;

drop policy if exists tenant_member_manage on academics.session_migration_logs;
drop policy if exists session_migration_logs_member_read on academics.session_migration_logs;
create policy session_migration_logs_member_read
on academics.session_migration_logs for select to authenticated
using (private.is_school_member(school_id));
revoke insert, update, delete on academics.session_migration_logs from anon, authenticated;
grant select on academics.session_migration_logs to authenticated;

create or replace function academics.migrate_student_enrollments(
  p_school_id uuid, p_from_session_id uuid, p_to_session_id uuid
) returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_source_enrollments jsonb;
  v_source_student_ids uuid[];
  v_created_student_ids uuid[];
  v_skipped_student_ids uuid[];
  v_inserted_count integer;
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Not authorized for this school' using errcode = '42501';
  end if;
  if p_from_session_id = p_to_session_id then
    raise exception 'Source and target sessions must be different' using errcode = '22023';
  end if;
  if not exists (
    select 1 from academics.academic_sessions
    where school_id = p_school_id and id = p_from_session_id
  ) or not exists (
    select 1 from academics.academic_sessions
    where school_id = p_school_id and id = p_to_session_id
  ) then
    raise exception 'Both academic sessions must belong to this school' using errcode = '23503';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'enrollment_id', e.id,
    'student_id', e.student_id,
    'class_id', e.class_id,
    'section_id', e.section_id,
    'roll_number', e.roll_number,
    'enrollment_status', e.enrollment_status
  ) order by e.id), '[]'::jsonb),
  coalesce(array_agg(e.student_id order by e.student_id), '{}'::uuid[])
  into v_source_enrollments, v_source_student_ids
  from people.student_enrollments e
  where e.school_id = p_school_id and e.session_id = p_from_session_id;

  with inserted as (
    insert into people.student_enrollments(
      school_id, student_id, session_id, class_id, section_id, roll_number, enrollment_status
    )
    select e.school_id, e.student_id, p_to_session_id, e.class_id, e.section_id,
      e.roll_number, coalesce(e.enrollment_status, 'active')
    from people.student_enrollments e
    where e.school_id = p_school_id and e.session_id = p_from_session_id
    on conflict (school_id, student_id, session_id) do nothing
    returning student_id
  )
  select coalesce(array_agg(i.student_id order by i.student_id), '{}'::uuid[])
  into v_created_student_ids
  from inserted i;

  select coalesce(array_agg(x.student_id order by x.student_id), '{}'::uuid[])
  into v_skipped_student_ids
  from (
    select unnest(v_source_student_ids) as student_id
    except
    select unnest(v_created_student_ids) as student_id
  ) x;

  v_inserted_count := cardinality(v_created_student_ids);
  insert into academics.session_migration_logs(
    school_id, from_session_id, to_session_id, migrated_count, details
  ) values (
    p_school_id, p_from_session_id, p_to_session_id, v_inserted_count,
    jsonb_build_object(
      'operation', 'copy_enrollments',
      'source_enrollments', v_source_enrollments,
      'created_student_ids', to_jsonb(v_created_student_ids),
      'skipped_student_ids', to_jsonb(v_skipped_student_ids),
      'source_enrollment_count', jsonb_array_length(v_source_enrollments),
      'created_count', v_inserted_count,
      'skipped_count', cardinality(v_skipped_student_ids)
    )
  );
  return v_inserted_count;
end;
$function$;
revoke all on function academics.migrate_student_enrollments(uuid, uuid, uuid) from public, anon;
grant execute on function academics.migrate_student_enrollments(uuid, uuid, uuid) to authenticated;
revoke all on function academics.is_valid_session_migration_details(jsonb, integer) from public, anon, authenticated;

-- #236: enforce school storage limits on every object whose first path segment
-- is a real school UUID. Zero storage_mb retains the documented unlimited meaning.
create or replace function private.enforce_school_storage_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_school_id uuid;
  v_features jsonb;
  v_limit_mb bigint;
  v_used_bytes bigint;
  v_new_bytes bigint;
begin
  begin
    v_school_id := nullif(split_part(new.name, '/', 1), '')::uuid;
  exception when invalid_text_representation then
    return new;
  end;
  if not exists (select 1 from core.schools s where s.id = v_school_id) then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_school_id::text || ':storage-quota', 0));
  select p.features into v_features
  from platform.subscriptions s
  join platform.subscription_plans p on p.id = s.plan_id
  where s.school_id = v_school_id
    and s.status in ('trial', 'active', 'past_due')
    and (s.expires_at is null or s.expires_at > now() or s.grace_period_ends_at > now())
  order by s.started_at desc nulls last
  limit 1;
  if not found then
    raise exception 'No active school storage plan is available' using errcode = '23514';
  end if;

  v_limit_mb := coalesce(nullif(v_features->'limits'->>'storage_mb', '')::bigint, 0);
  if v_limit_mb <= 0 then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(sum(case when o.metadata->>'size' ~ '^[0-9]+$' then (o.metadata->>'size')::bigint else 0 end), 0)
    into v_used_bytes
    from storage.objects o
    where split_part(o.name, '/', 1) = v_school_id::text
      and o.id <> old.id;
  else
    select coalesce(sum(case when o.metadata->>'size' ~ '^[0-9]+$' then (o.metadata->>'size')::bigint else 0 end), 0)
    into v_used_bytes
    from storage.objects o
    where split_part(o.name, '/', 1) = v_school_id::text;
  end if;

  v_new_bytes := case when new.metadata->>'size' ~ '^[0-9]+$' then (new.metadata->>'size')::bigint else 0 end;
  if v_used_bytes + v_new_bytes > v_limit_mb * 1048576 then
    raise exception 'School storage quota exceeded. Plan limit: % MB; current usage: % MB.',
      v_limit_mb, round(v_used_bytes::numeric / 1048576, 2)
      using errcode = '53100';
  end if;
  return new;
end;
$function$;
drop trigger if exists storage_objects_school_quota_guard on storage.objects;
create trigger storage_objects_school_quota_guard
before insert or update of bucket_id, name, metadata
on storage.objects
for each row execute function private.enforce_school_storage_quota();

create or replace function platform.get_school_storage_usage(p_school_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_used_bytes bigint;
  v_limit_mb bigint;
begin
  if auth.uid() is null or not private.is_school_member(p_school_id) then
    raise exception 'Active school membership required' using errcode = '42501';
  end if;
  select coalesce(sum(case when o.metadata->>'size' ~ '^[0-9]+$' then (o.metadata->>'size')::bigint else 0 end), 0)
  into v_used_bytes
  from storage.objects o
  where split_part(o.name, '/', 1) = p_school_id::text;

  select coalesce(nullif(p.features->'limits'->>'storage_mb', '')::bigint, 0)
  into v_limit_mb
  from platform.subscriptions s
  join platform.subscription_plans p on p.id = s.plan_id
  where s.school_id = p_school_id
  order by s.started_at desc nulls last
  limit 1;

  return jsonb_build_object(
    'used_bytes', v_used_bytes,
    'used_mb', round(v_used_bytes::numeric / 1048576, 2),
    'limit_mb', coalesce(v_limit_mb, 0)
  );
end;
$function$;
revoke all on function platform.get_school_storage_usage(uuid) from public, anon;
grant execute on function platform.get_school_storage_usage(uuid) to authenticated;
revoke all on function private.enforce_school_storage_quota() from public, anon, authenticated;
