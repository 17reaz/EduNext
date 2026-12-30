CREATE OR REPLACE FUNCTION assessment.save_exam_marks_batch(p_school_id uuid, p_exam_subject_id uuid, p_records jsonb)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  v_subject assessment.exam_subjects%rowtype;
  v_count integer := 0;
  v_inserted integer := 0;
  v_bad integer;
BEGIN
  IF auth.uid() IS NULL
    OR NOT private.has_school_table_permission(p_school_id, 'assessment', 'marks', 'create')
    OR NOT private.has_school_table_permission(p_school_id, 'assessment', 'marks', 'update') THEN
    RAISE EXCEPTION 'Not authorized to enter exam marks';
  END IF;

  IF p_records IS NULL OR jsonb_typeof(p_records) <> 'array' OR jsonb_array_length(p_records) = 0 THEN
    RAISE EXCEPTION 'Marks batch must contain at least one record';
  END IF;

  SELECT es.* INTO v_subject
  FROM assessment.exam_subjects es
  JOIN assessment.exams e ON e.id = es.exam_id AND e.school_id = es.school_id
  WHERE es.school_id = p_school_id
    AND es.id = p_exam_subject_id
    AND e.status = 'draft'
  FOR UPDATE OF e;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Draft exam subject not found';
  END IF;

  IF (SELECT count(*) FROM jsonb_to_recordset(p_records) AS x(student_id uuid, obtained_marks numeric))
    <> (SELECT count(DISTINCT student_id) FROM jsonb_to_recordset(p_records) AS x(student_id uuid, obtained_marks numeric)) THEN
    RAISE EXCEPTION 'Duplicate students are not allowed in a marks batch';
  END IF;

  SELECT count(*) INTO v_bad
  FROM jsonb_to_recordset(p_records) AS x(student_id uuid, obtained_marks numeric)
  WHERE x.student_id IS NULL
    OR (x.obtained_marks IS NOT NULL AND (x.obtained_marks < 0 OR x.obtained_marks > v_subject.total_marks))
    OR NOT EXISTS (
      SELECT 1
      FROM assessment.exams e
      JOIN people.student_enrollments se
        ON se.school_id = e.school_id AND se.session_id = e.session_id
      WHERE e.school_id = p_school_id
        AND e.id = v_subject.exam_id
        AND se.student_id = x.student_id
        AND se.enrollment_status = 'active'
        AND (e.class_id IS NULL OR e.class_id = se.class_id)
        AND (e.section_id IS NULL OR e.section_id = se.section_id)
    );

  IF v_bad > 0 THEN
    RAISE EXCEPTION 'Marks contain an invalid value or a student outside the active exam enrollment scope';
  END IF;

  DELETE FROM assessment.marks m
  USING jsonb_to_recordset(p_records) AS x(student_id uuid, obtained_marks numeric)
  WHERE x.obtained_marks IS NULL
    AND m.school_id = p_school_id
    AND m.exam_subject_id = p_exam_subject_id
    AND m.student_id = x.student_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO assessment.marks(school_id, exam_subject_id, student_id, obtained_marks)
  SELECT p_school_id, p_exam_subject_id, x.student_id, x.obtained_marks
  FROM jsonb_to_recordset(p_records) AS x(student_id uuid, obtained_marks numeric)
  WHERE x.obtained_marks IS NOT NULL
  ON CONFLICT (school_id, exam_subject_id, student_id)
  DO UPDATE SET obtained_marks = EXCLUDED.obtained_marks;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  RETURN v_count + v_inserted;
END
$function$;
