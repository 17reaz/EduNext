-- Academic operations expansion for EduNex.
CREATE TABLE IF NOT EXISTS academics.substitutions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 session_id uuid NOT NULL, class_id uuid NOT NULL, section_id uuid, subject_id uuid NOT NULL,
 absent_staff_id uuid NOT NULL, substitute_staff_id uuid NOT NULL, substitution_date date NOT NULL,
 period_no smallint NOT NULL CHECK(period_no > 0), status text NOT NULL DEFAULT 'assigned' CHECK(status IN ('assigned','completed','cancelled')),
 notes text, created_by uuid DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(school_id,session_id) REFERENCES academics.academic_sessions(school_id,id),
 FOREIGN KEY(school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY(school_id,section_id) REFERENCES academics.sections(school_id,id),
 FOREIGN KEY(school_id,subject_id) REFERENCES academics.subjects(school_id,id),
 FOREIGN KEY(school_id,absent_staff_id) REFERENCES people.staff(school_id,id),
 FOREIGN KEY(school_id,substitute_staff_id) REFERENCES people.staff(school_id,id),
 CHECK(absent_staff_id <> substitute_staff_id), UNIQUE(school_id,id)
);
CREATE TABLE IF NOT EXISTS academics.syllabus_units (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 session_id uuid NOT NULL, class_id uuid NOT NULL, subject_id uuid NOT NULL, unit_no smallint NOT NULL CHECK(unit_no > 0),
 title text NOT NULL, description text, planned_start date, planned_end date,
 status text NOT NULL DEFAULT 'not_started' CHECK(status IN ('not_started','in_progress','completed')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(school_id,session_id) REFERENCES academics.academic_sessions(school_id,id),
 FOREIGN KEY(school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY(school_id,subject_id) REFERENCES academics.subjects(school_id,id),
 UNIQUE(school_id,id), UNIQUE(school_id,session_id,class_id,subject_id,unit_no),
 CHECK(planned_end IS NULL OR planned_start IS NULL OR planned_end >= planned_start)
);
CREATE TABLE IF NOT EXISTS academics.curriculum_frameworks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 name text NOT NULL, version text, description text, is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id,id), UNIQUE(school_id,name,version)
);
CREATE TABLE IF NOT EXISTS academics.curriculum_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 session_id uuid NOT NULL, framework_id uuid, class_id uuid NOT NULL, subject_id uuid NOT NULL,
 title text NOT NULL, learning_outcomes text, content text, start_date date, end_date date,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','in_progress','completed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(school_id,session_id) REFERENCES academics.academic_sessions(school_id,id),
 FOREIGN KEY(school_id,framework_id) REFERENCES academics.curriculum_frameworks(school_id,id),
 FOREIGN KEY(school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY(school_id,subject_id) REFERENCES academics.subjects(school_id,id),
 UNIQUE(school_id,id), CHECK(end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE TABLE IF NOT EXISTS academics.academic_book_lists (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 session_id uuid NOT NULL, class_id uuid NOT NULL, subject_id uuid NOT NULL, title text NOT NULL,
 author text, publisher text, isbn text, is_required boolean NOT NULL DEFAULT true, notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(school_id,session_id) REFERENCES academics.academic_sessions(school_id,id),
 FOREIGN KEY(school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY(school_id,subject_id) REFERENCES academics.subjects(school_id,id), UNIQUE(school_id,id)
);
CREATE TABLE IF NOT EXISTS academics.session_migration_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 from_session_id uuid NOT NULL, to_session_id uuid NOT NULL, migrated_by uuid DEFAULT auth.uid(),
 migrated_count integer NOT NULL DEFAULT 0, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(school_id,from_session_id) REFERENCES academics.academic_sessions(school_id,id),
 FOREIGN KEY(school_id,to_session_id) REFERENCES academics.academic_sessions(school_id,id),
 UNIQUE(school_id,id), CHECK(from_session_id <> to_session_id)
);
CREATE INDEX IF NOT EXISTS idx_academic_routines_school_day ON academics.class_routines(school_id,weekday,period_no);
CREATE INDEX IF NOT EXISTS idx_academic_assignments_school_session ON academics.teacher_assignments(school_id,session_id,class_id);
CREATE INDEX IF NOT EXISTS idx_academic_lessons_school_session_date ON academics.lesson_plans(school_id,session_id,planned_date);
CREATE INDEX IF NOT EXISTS idx_academic_substitutions_school_date ON academics.substitutions(school_id,substitution_date,period_no);
CREATE INDEX IF NOT EXISTS idx_academic_syllabus_school_scope ON academics.syllabus_units(school_id,session_id,class_id,subject_id);
CREATE INDEX IF NOT EXISTS idx_academic_curriculum_plans_school_scope ON academics.curriculum_plans(school_id,session_id,class_id,subject_id);
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT unnest(ARRAY['substitutions','syllabus_units','curriculum_frameworks','curriculum_plans','academic_book_lists','session_migration_logs']) AS table_name LOOP
  EXECUTE format('ALTER TABLE academics.%I ENABLE ROW LEVEL SECURITY',t.table_name);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON academics.%I TO authenticated',t.table_name);
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='academics' AND tablename=t.table_name AND policyname='tenant_member_manage') THEN
   EXECUTE format('CREATE POLICY tenant_member_manage ON academics.%I FOR ALL TO authenticated USING(private.is_school_member(school_id)) WITH CHECK(private.is_school_member(school_id))',t.table_name);
  END IF;
 END LOOP;
END $$;
GRANT USAGE ON SCHEMA academics TO authenticated;
