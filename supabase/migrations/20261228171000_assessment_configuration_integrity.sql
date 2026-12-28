create or replace function assessment.prevent_exam_routine_conflicts()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.school_id::text, 0));

  if exists (
    select 1
    from assessment.exam_routines existing
    where existing.school_id = new.school_id
      and existing.id is distinct from new.id
      and new.starts_at < existing.ends_at
      and new.ends_at > existing.starts_at
      and (
        (new.invigilator_id is not null and existing.invigilator_id = new.invigilator_id)
        or
        (nullif(pg_catalog.btrim(new.room), '') is not null
          and pg_catalog.lower(pg_catalog.btrim(existing.room)) = pg_catalog.lower(pg_catalog.btrim(new.room)))
      )
  ) then
    raise exception 'The invigilator or room is already assigned during this examination time.';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_exam_routine_conflicts_before_write on assessment.exam_routines;
create trigger prevent_exam_routine_conflicts_before_write
before insert or update of school_id, starts_at, ends_at, room, invigilator_id
on assessment.exam_routines
for each row execute function assessment.prevent_exam_routine_conflicts();

create or replace function assessment.prevent_grade_scale_overlap()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.school_id::text, 0));

  if exists (
    select 1
    from assessment.grade_scales existing
    where existing.school_id = new.school_id
      and existing.id is distinct from new.id
      and new.min_percentage <= existing.max_percentage
      and new.max_percentage >= existing.min_percentage
  ) then
    raise exception 'Grade percentage ranges cannot overlap another configured grade.';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_grade_scale_overlap_before_write on assessment.grade_scales;
create trigger prevent_grade_scale_overlap_before_write
before insert or update of school_id, min_percentage, max_percentage
on assessment.grade_scales
for each row execute function assessment.prevent_grade_scale_overlap();
