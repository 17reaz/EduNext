-- Batch 2: enforce class/section ownership and prevent scheduling collisions.
-- NOT VALID foreign keys protect all new writes while allowing existing data
-- to be audited and repaired before validation.

CREATE UNIQUE INDEX IF NOT EXISTS sections_school_class_id_id_unique
  ON academics.sections (school_id, class_id, id);

ALTER TABLE academics.class_routines
  DROP CONSTRAINT IF EXISTS class_routines_school_id_section_id_fkey;
ALTER TABLE academics.class_routines
  ADD CONSTRAINT class_routines_section_matches_class_fk
  FOREIGN KEY (school_id, class_id, section_id)
  REFERENCES academics.sections (school_id, class_id, id)
  NOT VALID;

ALTER TABLE academics.teacher_assignments
  DROP CONSTRAINT IF EXISTS teacher_assignments_school_id_section_id_fkey;
ALTER TABLE academics.teacher_assignments
  ADD CONSTRAINT teacher_assignments_section_matches_class_fk
  FOREIGN KEY (school_id, class_id, section_id)
  REFERENCES academics.sections (school_id, class_id, id)
  NOT VALID;

ALTER TABLE academics.lesson_plans
  DROP CONSTRAINT IF EXISTS lesson_plans_school_id_section_id_fkey;
ALTER TABLE academics.lesson_plans
  ADD CONSTRAINT lesson_plans_section_matches_class_fk
  FOREIGN KEY (school_id, class_id, section_id)
  REFERENCES academics.sections (school_id, class_id, id)
  NOT VALID;

ALTER TABLE academics.substitutions
  DROP CONSTRAINT IF EXISTS substitutions_school_id_section_id_fkey;
ALTER TABLE academics.substitutions
  ADD CONSTRAINT substitutions_section_matches_class_fk
  FOREIGN KEY (school_id, class_id, section_id)
  REFERENCES academics.sections (school_id, class_id, id)
  NOT VALID;

ALTER TABLE assessment.exams
  DROP CONSTRAINT IF EXISTS exams_section_school_fk;
ALTER TABLE assessment.exams
  ADD CONSTRAINT exams_section_matches_class_fk
  FOREIGN KEY (school_id, class_id, section_id)
  REFERENCES academics.sections (school_id, class_id, id)
  NOT VALID;

-- Advisory locks serialize conflicting writes from concurrent clients.
CREATE OR REPLACE FUNCTION academics.guard_class_routine_overlap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.school_id::text || ':class-routine-overlap', 0)
  );

  IF EXISTS (
    SELECT 1 FROM academics.class_routines r
    WHERE r.school_id = NEW.school_id
      AND r.id IS DISTINCT FROM NEW.id
      AND r.weekday = NEW.weekday
      AND NEW.starts_at < r.ends_at AND r.starts_at < NEW.ends_at
      AND (
        (NEW.staff_id IS NOT NULL AND r.staff_id = NEW.staff_id)
        OR
        (NULLIF(pg_catalog.btrim(NEW.room), '') IS NOT NULL
          AND pg_catalog.lower(pg_catalog.btrim(r.room)) = pg_catalog.lower(pg_catalog.btrim(NEW.room)))
      )
  ) THEN
    RAISE EXCEPTION 'The selected teacher or room is already booked during this time.'
      USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS class_routine_overlap_guard ON academics.class_routines;
CREATE TRIGGER class_routine_overlap_guard
BEFORE INSERT OR UPDATE OF school_id, weekday, starts_at, ends_at, staff_id, room
ON academics.class_routines
FOR EACH ROW EXECUTE FUNCTION academics.guard_class_routine_overlap();

CREATE OR REPLACE FUNCTION academics.guard_teacher_assignment_duplicate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.school_id::text || ':teacher-assignment:' ||
      NEW.session_id::text || ':' || NEW.staff_id::text || ':' ||
      NEW.class_id::text || ':' || NEW.subject_id::text || ':' ||
      COALESCE(NEW.section_id::text, 'no-section'), 0)
  );
  IF EXISTS (
    SELECT 1 FROM academics.teacher_assignments a
    WHERE a.school_id = NEW.school_id
      AND a.id IS DISTINCT FROM NEW.id
      AND a.session_id = NEW.session_id
      AND a.staff_id = NEW.staff_id
      AND a.class_id = NEW.class_id
      AND a.subject_id = NEW.subject_id
      AND a.section_id IS NOT DISTINCT FROM NEW.section_id
  ) THEN
    RAISE EXCEPTION 'This teacher is already assigned to this class, section and subject for the selected session.'
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS teacher_assignment_duplicate_guard ON academics.teacher_assignments;
CREATE TRIGGER teacher_assignment_duplicate_guard
BEFORE INSERT OR UPDATE OF school_id, session_id, staff_id, class_id, section_id, subject_id
ON academics.teacher_assignments
FOR EACH ROW EXECUTE FUNCTION academics.guard_teacher_assignment_duplicate();

CREATE OR REPLACE FUNCTION academics.guard_substitution_duplicate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status <> 'cancelled' THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(NEW.school_id::text || ':substitution:' ||
        NEW.substitution_date::text || ':' || NEW.class_id::text || ':' ||
        COALESCE(NEW.section_id::text, 'no-section') || ':' || NEW.period_no::text, 0)
    );
    IF EXISTS (
      SELECT 1 FROM academics.substitutions s
      WHERE s.school_id = NEW.school_id
        AND s.id IS DISTINCT FROM NEW.id
        AND s.status <> 'cancelled'
        AND s.substitution_date = NEW.substitution_date
        AND s.class_id = NEW.class_id
        AND s.section_id IS NOT DISTINCT FROM NEW.section_id
        AND s.period_no = NEW.period_no
    ) THEN
      RAISE EXCEPTION 'An active substitution already exists for this class period.'
        USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS substitution_duplicate_guard ON academics.substitutions;
CREATE TRIGGER substitution_duplicate_guard
BEFORE INSERT OR UPDATE OF school_id, substitution_date, class_id, section_id, period_no, status
ON academics.substitutions
FOR EACH ROW EXECUTE FUNCTION academics.guard_substitution_duplicate();
