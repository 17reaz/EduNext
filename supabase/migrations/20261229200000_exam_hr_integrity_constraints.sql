-- Issues #93, #96 and #97: validate exam subject mapping and enforce unambiguous defaults/grade bands.
create or replace function private.validate_exam_subject_class_mapping()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_class_id uuid;
begin
  select e.class_id into v_class_id
  from assessment.exams e
  where e.school_id = new.school_id and e.id = new.exam_id
  for share;
  if not found then raise exception 'Exam does not belong to this school' using errcode = '23503'; end if;

  if v_class_id is not null and not exists (
    select 1 from academics.class_subjects cs
    where cs.school_id = new.school_id
      and cs.class_id = v_class_id
      and cs.subject_id = new.subject_id
  ) then
    raise exception 'This subject is not assigned to the exam class' using errcode = '23514';
  end if;
  return new;
end
$function$;

drop trigger if exists exam_subjects_validate_class_mapping on assessment.exam_subjects;
create trigger exam_subjects_validate_class_mapping
before insert or update of school_id, exam_id, subject_id
on assessment.exam_subjects
for each row execute function private.validate_exam_subject_class_mapping();

-- Resolve legacy duplicate active defaults deterministically before adding the unique index.
with ranked_defaults as (
  select id, row_number() over (partition by school_id order by created_at, id) as row_no
  from public.hr_work_schedules
  where is_default = true and is_active = true
)
update public.hr_work_schedules s
set is_default = false
from ranked_defaults r
where r.id = s.id and r.row_no > 1;

create unique index if not exists hr_work_schedules_one_active_default_per_school
  on public.hr_work_schedules (school_id)
  where is_default = true and is_active = true;

create or replace function private.prevent_overlapping_grade_scale_ranges()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(new.school_id::text),
    pg_catalog.hashtext('assessment_grade_scale_ranges')
  );
  if exists (
    select 1 from assessment.grade_scales g
    where g.school_id = new.school_id
      and g.id is distinct from new.id
      and numrange(g.min_percentage, g.max_percentage, '[]')
          && numrange(new.min_percentage, new.max_percentage, '[]')
  ) then
    raise exception 'Grade scale percentage ranges cannot overlap within a school' using errcode = '23P01';
  end if;
  return new;
end
$function$;

drop trigger if exists grade_scales_prevent_overlap on assessment.grade_scales;
create trigger grade_scales_prevent_overlap
before insert or update of school_id, min_percentage, max_percentage
on assessment.grade_scales
for each row execute function private.prevent_overlapping_grade_scale_ranges();

revoke all on function private.validate_exam_subject_class_mapping() from public, anon, authenticated;
revoke all on function private.prevent_overlapping_grade_scale_ranges() from public, anon, authenticated;
