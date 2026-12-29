-- Issue #90: require every expected student/subject pair before publishing an exam.
create or replace function assessment.publish_exam_result(p_school_id uuid, p_exam_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_exam assessment.exams%rowtype;
  v_expected_students bigint;
  v_subject_count bigint;
  v_missing_combinations bigint;
begin
  select * into v_exam
  from assessment.exams
  where id = p_exam_id and school_id = p_school_id
  for update;
  if not found then raise exception 'Exam not found.' using errcode = 'P0002'; end if;
  if v_exam.status = 'published' then raise exception 'Exam result is already published.' using errcode = '22023'; end if;

  select count(*) into v_subject_count
  from assessment.exam_subjects
  where school_id = p_school_id and exam_id = p_exam_id;
  if v_subject_count = 0 then raise exception 'Add at least one subject before publishing.' using errcode = '22023'; end if;

  select count(*) into v_expected_students
  from people.student_enrollments se
  where se.school_id = p_school_id
    and se.session_id = v_exam.session_id
    and se.enrollment_status = 'active'
    and (v_exam.class_id is null or se.class_id = v_exam.class_id)
    and (v_exam.section_id is null or se.section_id = v_exam.section_id);
  if v_expected_students = 0 then
    raise exception 'No active students are enrolled in this exam scope.' using errcode = '22023';
  end if;

  select count(*) into v_missing_combinations
  from people.student_enrollments se
  cross join assessment.exam_subjects es
  where se.school_id = p_school_id
    and se.session_id = v_exam.session_id
    and se.enrollment_status = 'active'
    and (v_exam.class_id is null or se.class_id = v_exam.class_id)
    and (v_exam.section_id is null or se.section_id = v_exam.section_id)
    and es.school_id = p_school_id
    and es.exam_id = p_exam_id
    and not exists (
      select 1
      from assessment.marks m
      where m.school_id = p_school_id
        and m.exam_subject_id = es.id
        and m.student_id = se.student_id
    );

  if v_missing_combinations > 0 then
    raise exception 'Cannot publish: % student/subject mark combinations are missing.', v_missing_combinations
      using errcode = '23514';
  end if;

  update assessment.exams
  set status = 'published', published_at = now()
  where id = p_exam_id and school_id = p_school_id;
end
$function$;

revoke all on function assessment.publish_exam_result(uuid,uuid) from public, anon;
grant execute on function assessment.publish_exam_result(uuid,uuid) to authenticated;
