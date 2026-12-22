alter table assessment.exams
  add column if not exists exam_type text not null default 'term',
  add column if not exists class_id uuid,
  add column if not exists section_id uuid,
  add column if not exists status text not null default 'draft',
  add column if not exists published_at timestamptz;

alter table assessment.exams
  add constraint exams_class_school_fk foreign key (school_id, class_id) references academics.classes(school_id, id) on delete restrict,
  add constraint exams_section_school_fk foreign key (school_id, section_id) references academics.sections(school_id, id) on delete restrict,
  add constraint exams_status_check check (status in ('draft', 'published')),
  add constraint exams_exam_type_check check (length(trim(exam_type)) > 0);

alter table assessment.exam_subjects
  add column if not exists exam_date date,
  add constraint exam_subjects_marks_check check (total_marks > 0 and pass_marks >= 0 and pass_marks <= total_marks),
  add constraint exam_subjects_exam_subject_unique unique (school_id, exam_id, subject_id);

create unique index if not exists marks_exam_subject_student_unique on assessment.marks (school_id, exam_subject_id, student_id);
create index if not exists exams_school_session_idx on assessment.exams (school_id, session_id, exam_date desc);
create index if not exists exam_subjects_school_exam_idx on assessment.exam_subjects (school_id, exam_id);
create index if not exists marks_school_subject_idx on assessment.marks (school_id, exam_subject_id);

create or replace function assessment.validate_exam_mark()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_total numeric; v_exam_status text; v_class_id uuid; v_section_id uuid; v_session_id uuid;
begin
  select es.total_marks, e.status, e.class_id, e.section_id, e.session_id
    into v_total, v_exam_status, v_class_id, v_section_id, v_session_id
  from assessment.exam_subjects es join assessment.exams e on e.id = es.exam_id and e.school_id = es.school_id
  where es.id = new.exam_subject_id and es.school_id = new.school_id;
  if not found then raise exception 'Exam subject was not found for this school.'; end if;
  if v_exam_status = 'published' then raise exception 'Marks cannot be changed after the exam result is published.'; end if;
  if new.obtained_marks < 0 or new.obtained_marks > v_total then raise exception 'Obtained marks must be between 0 and the subject full marks (%).', v_total; end if;
  if not exists (select 1 from people.student_enrollments se where se.school_id = new.school_id and se.student_id = new.student_id and se.session_id = v_session_id and (v_class_id is null or se.class_id = v_class_id) and (v_section_id is null or se.section_id = v_section_id) and se.enrollment_status = 'active') then
    raise exception 'Student is not actively enrolled in the exam class and academic session.';
  end if;
  return new;
end;
$$;
drop trigger if exists validate_exam_mark_before_write on assessment.marks;
create trigger validate_exam_mark_before_write before insert or update of school_id, exam_subject_id, student_id, obtained_marks on assessment.marks for each row execute function assessment.validate_exam_mark();

create or replace function assessment.prevent_published_exam_changes()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if old.status = 'published' then raise exception 'Published exams are locked. Unpublish the result before making changes.'; end if;
  return new;
end;
$$;
drop trigger if exists prevent_published_exam_changes on assessment.exams;
create trigger prevent_published_exam_changes before update on assessment.exams for each row execute function assessment.prevent_published_exam_changes();

create or replace function assessment.publish_exam_result(p_school_id uuid, p_exam_id uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
declare v_exam assessment.exams%rowtype; v_expected bigint; v_recorded bigint;
begin
  select * into v_exam from assessment.exams where id = p_exam_id and school_id = p_school_id for update;
  if not found then raise exception 'Exam not found.'; end if;
  if v_exam.status = 'published' then raise exception 'Exam result is already published.'; end if;
  if not exists (select 1 from assessment.exam_subjects where school_id = p_school_id and exam_id = p_exam_id) then raise exception 'Add at least one subject before publishing.'; end if;
  select count(*) into v_expected from people.student_enrollments se where se.school_id = p_school_id and se.session_id = v_exam.session_id and se.enrollment_status = 'active' and (v_exam.class_id is null or se.class_id = v_exam.class_id) and (v_exam.section_id is null or se.section_id = v_exam.section_id);
  select count(*) into v_recorded from assessment.marks m join assessment.exam_subjects es on es.id = m.exam_subject_id and es.school_id = m.school_id where m.school_id = p_school_id and es.exam_id = p_exam_id;
  if v_expected = 0 then raise exception 'No active students are enrolled in this exam scope.'; end if;
  if v_recorded < v_expected * (select count(*) from assessment.exam_subjects where school_id = p_school_id and exam_id = p_exam_id) then raise exception 'Every active student must have marks entered for every exam subject before publishing.'; end if;
  update assessment.exams set status = 'published', published_at = now() where id = p_exam_id and school_id = p_school_id;
end;
$$;
grant usage on schema assessment to authenticated;
grant select, insert, update, delete on assessment.exams, assessment.exam_subjects, assessment.marks to authenticated;
grant execute on function assessment.publish_exam_result(uuid, uuid) to authenticated;
