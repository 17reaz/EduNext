CREATE UNIQUE INDEX IF NOT EXISTS student_enrollments_school_student_session_uidx
ON people.student_enrollments(school_id,student_id,session_id);

CREATE OR REPLACE FUNCTION academics.migrate_student_enrollments(
 p_school_id uuid, p_from_session_id uuid, p_to_session_id uuid
) RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = academics, people, private, pg_temp
AS $$
DECLARE inserted_count integer;
BEGIN
 IF auth.uid() IS NULL OR NOT private.is_school_member(p_school_id) THEN
  RAISE EXCEPTION 'Not authorized for this school';
 END IF;
 IF p_from_session_id = p_to_session_id THEN
  RAISE EXCEPTION 'Source and target sessions must be different';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM academics.academic_sessions WHERE school_id=p_school_id AND id=p_from_session_id) OR
    NOT EXISTS (SELECT 1 FROM academics.academic_sessions WHERE school_id=p_school_id AND id=p_to_session_id) THEN
  RAISE EXCEPTION 'Both academic sessions must belong to this school';
 END IF;
 INSERT INTO people.student_enrollments(school_id,student_id,session_id,class_id,section_id,roll_number,enrollment_status)
 SELECT e.school_id,e.student_id,p_to_session_id,e.class_id,e.section_id,e.roll_number,coalesce(e.enrollment_status,'active')
 FROM people.student_enrollments e
 WHERE e.school_id=p_school_id AND e.session_id=p_from_session_id
 ON CONFLICT (school_id,student_id,session_id) DO NOTHING;
 GET DIAGNOSTICS inserted_count = ROW_COUNT;
 INSERT INTO academics.session_migration_logs(school_id,from_session_id,to_session_id,migrated_count,details)
 VALUES(p_school_id,p_from_session_id,p_to_session_id,inserted_count,
 jsonb_build_object('operation','copy_enrollments','source_session_id',p_from_session_id,'target_session_id',p_to_session_id));
 RETURN inserted_count;
END;
$$;
REVOKE ALL ON FUNCTION academics.migrate_student_enrollments(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION academics.migrate_student_enrollments(uuid,uuid,uuid) TO authenticated;