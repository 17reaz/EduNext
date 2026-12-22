create or replace function assessment.prevent_published_exam_changes()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare v_exam_id uuid; v_school_id uuid; v_status text; v_exam_subject_id uuid;
begin
  if tg_table_name = 'exams' then
    v_status := old.status;
  elsif tg_table_name = 'exam_subjects' then
    v_exam_id := case when tg_op = 'DELETE' then old.exam_id else new.exam_id end;
    v_school_id := case when tg_op = 'DELETE' then old.school_id else new.school_id end;
    select status into v_status from assessment.exams where id = v_exam_id and school_id = v_school_id;
  else
    v_exam_subject_id := case when tg_op = 'DELETE' then old.exam_subject_id else new.exam_subject_id end;
    v_school_id := case when tg_op = 'DELETE' then old.school_id else new.school_id end;
    select e.status into v_status
    from assessment.exam_subjects es
    join assessment.exams e on e.id = es.exam_id and e.school_id = es.school_id
    where es.id = v_exam_subject_id and es.school_id = v_school_id;
  end if;
  if v_status = 'published' then
    raise exception 'Published exam records are locked. Contact a school administrator for a controlled correction.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
drop trigger if exists prevent_published_marks_changes on assessment.marks;
create trigger prevent_published_marks_changes before insert or update or delete on assessment.marks for each row execute function assessment.prevent_published_exam_changes();
drop trigger if exists prevent_published_exam_subject_changes on assessment.exam_subjects;
create trigger prevent_published_exam_subject_changes before insert or update or delete on assessment.exam_subjects for each row execute function assessment.prevent_published_exam_changes();
