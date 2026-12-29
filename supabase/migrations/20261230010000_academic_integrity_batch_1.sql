-- Batch 1: close gaps in academic subject, timetable and grade-scale integrity.
-- Existing invalid rows are not rewritten; NOT VALID checks protect new writes
-- while allowing a separately planned data-cleanup pass.

ALTER TABLE academics.class_routines
  ADD CONSTRAINT class_routines_period_positive
  CHECK (period_no > 0) NOT VALID;

ALTER TABLE academics.lesson_plans
  ADD CONSTRAINT lesson_plans_status_allowed
  CHECK (status IN ('draft', 'planned', 'completed')) NOT VALID;

CREATE OR REPLACE FUNCTION academics.normalize_and_check_subject_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.code := NULLIF(pg_catalog.upper(pg_catalog.btrim(NEW.code)), '');
  IF NEW.code IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(NEW.school_id::text || ':subject-code', 0)
    );
    IF EXISTS (
      SELECT 1
      FROM academics.subjects s
      WHERE s.school_id = NEW.school_id
        AND s.id IS DISTINCT FROM NEW.id
        AND s.code IS NOT NULL
        AND pg_catalog.upper(pg_catalog.btrim(s.code)) = NEW.code
    ) THEN
      RAISE EXCEPTION 'Subject code already exists in this school'
        USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS subjects_normalize_code ON academics.subjects;
CREATE TRIGGER subjects_normalize_code
BEFORE INSERT OR UPDATE OF school_id, code ON academics.subjects
FOR EACH ROW EXECUTE FUNCTION academics.normalize_and_check_subject_code();

-- Serialize grade-range writes per school so concurrent inserts cannot
-- introduce overlapping inclusive percentage bands.
CREATE OR REPLACE FUNCTION assessment.prevent_grade_scale_overlap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.school_id::text || ':grade-scale-range', 0)
  );
  IF EXISTS (
    SELECT 1
    FROM assessment.grade_scales g
    WHERE g.school_id = NEW.school_id
      AND g.id IS DISTINCT FROM NEW.id
      AND pg_catalog.numrange(g.min_percentage, g.max_percentage, '[]')
          && pg_catalog.numrange(NEW.min_percentage, NEW.max_percentage, '[]')
  ) THEN
    RAISE EXCEPTION 'Grade percentage ranges cannot overlap within a school'
      USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grade_scales_no_overlap ON assessment.grade_scales;
CREATE TRIGGER grade_scales_no_overlap
BEFORE INSERT OR UPDATE OF school_id, min_percentage, max_percentage
ON assessment.grade_scales
FOR EACH ROW EXECUTE FUNCTION assessment.prevent_grade_scale_overlap();
