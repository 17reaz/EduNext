-- Applied remotely as 20261221150855_module_domain_tables_and_tenant_rls.
CREATE SCHEMA IF NOT EXISTS admission;
CREATE SCHEMA IF NOT EXISTS discipline;
CREATE SCHEMA IF NOT EXISTS library;
CREATE SCHEMA IF NOT EXISTS transport;
CREATE SCHEMA IF NOT EXISTS inventory;
CREATE SCHEMA IF NOT EXISTS communications;
CREATE SCHEMA IF NOT EXISTS resources;
CREATE SCHEMA IF NOT EXISTS admin_service;
CREATE SCHEMA IF NOT EXISTS alumni;

CREATE TABLE IF NOT EXISTS admission.applicants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 applicant_no text NOT NULL, full_name text NOT NULL, date_of_birth date, gender text, guardian_name text, guardian_phone text,
 applied_class_id uuid, status text NOT NULL DEFAULT 'submitted', applied_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id, applicant_no),
 FOREIGN KEY (school_id, applied_class_id) REFERENCES academics.classes(school_id,id)
);
CREATE TABLE IF NOT EXISTS discipline.incidents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 student_id uuid NOT NULL, incident_date date NOT NULL DEFAULT CURRENT_DATE, category text NOT NULL, description text NOT NULL,
 action_taken text, status text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (school_id,student_id) REFERENCES people.students(school_id,id)
);
CREATE TABLE IF NOT EXISTS academics.class_routines (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 class_id uuid NOT NULL, section_id uuid, subject_id uuid NOT NULL, staff_id uuid, weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
 period_no smallint NOT NULL, starts_at time NOT NULL, ends_at time NOT NULL, room text, UNIQUE(school_id,id),
 FOREIGN KEY (school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY (school_id,section_id) REFERENCES academics.sections(school_id,id),
 FOREIGN KEY (school_id,subject_id) REFERENCES academics.subjects(school_id,id),
 FOREIGN KEY (school_id,staff_id) REFERENCES people.staff(school_id,id)
);
CREATE TABLE IF NOT EXISTS academics.teacher_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 staff_id uuid NOT NULL, class_id uuid NOT NULL, section_id uuid, subject_id uuid NOT NULL, session_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id,id),
 FOREIGN KEY (school_id,staff_id) REFERENCES people.staff(school_id,id),
 FOREIGN KEY (school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY (school_id,section_id) REFERENCES academics.sections(school_id,id),
 FOREIGN KEY (school_id,subject_id) REFERENCES academics.subjects(school_id,id),
 FOREIGN KEY (school_id,session_id) REFERENCES academics.academic_sessions(school_id,id)
);
CREATE TABLE IF NOT EXISTS academics.lesson_plans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 staff_id uuid, class_id uuid NOT NULL, section_id uuid, subject_id uuid NOT NULL, session_id uuid NOT NULL,
 title text NOT NULL, learning_objectives text, lesson_content text, planned_date date, status text NOT NULL DEFAULT 'draft',
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id,id),
 FOREIGN KEY (school_id,staff_id) REFERENCES people.staff(school_id,id),
 FOREIGN KEY (school_id,class_id) REFERENCES academics.classes(school_id,id),
 FOREIGN KEY (school_id,section_id) REFERENCES academics.sections(school_id,id),
 FOREIGN KEY (school_id,subject_id) REFERENCES academics.subjects(school_id,id),
 FOREIGN KEY (school_id,session_id) REFERENCES academics.academic_sessions(school_id,id)
);
CREATE TABLE IF NOT EXISTS library.books (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 isbn text, title text NOT NULL, author text, publisher text, category text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id,id)
);
CREATE TABLE IF NOT EXISTS library.book_copies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 book_id uuid NOT NULL, accession_no text NOT NULL, status text NOT NULL DEFAULT 'available',
 UNIQUE(school_id,accession_no), UNIQUE(school_id,id), FOREIGN KEY (school_id,book_id) REFERENCES library.books(school_id,id)
);
CREATE TABLE IF NOT EXISTS library.loans (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 book_copy_id uuid NOT NULL, student_id uuid NOT NULL, issued_at date NOT NULL DEFAULT CURRENT_DATE, due_at date NOT NULL,
 returned_at date, status text NOT NULL DEFAULT 'issued',
 FOREIGN KEY (school_id,book_copy_id) REFERENCES library.book_copies(school_id,id),
 FOREIGN KEY (school_id,student_id) REFERENCES people.students(school_id,id)
);
CREATE TABLE IF NOT EXISTS transport.vehicles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 registration_no text NOT NULL, vehicle_type text, capacity integer, status text NOT NULL DEFAULT 'active',
 UNIQUE(school_id,registration_no), UNIQUE(school_id,id)
);
CREATE TABLE IF NOT EXISTS transport.routes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 name text NOT NULL, start_point text, end_point text, monthly_fee numeric(12,2) NOT NULL DEFAULT 0,
 vehicle_id uuid, status text NOT NULL DEFAULT 'active',
 FOREIGN KEY (school_id,vehicle_id) REFERENCES transport.vehicles(school_id,id)
);
CREATE TABLE IF NOT EXISTS inventory.items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 sku text, name text NOT NULL, category text, unit text NOT NULL DEFAULT 'piece', reorder_level numeric(12,2) NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id,sku), UNIQUE(school_id,id)
);
CREATE TABLE IF NOT EXISTS inventory.stock_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 item_id uuid NOT NULL, movement_type text NOT NULL CHECK (movement_type IN ('in','out','adjustment')),
 quantity numeric(12,2) NOT NULL CHECK (quantity > 0), reference text, movement_date date NOT NULL DEFAULT CURRENT_DATE,
 FOREIGN KEY (school_id,item_id) REFERENCES inventory.items(school_id,id)
);
CREATE TABLE IF NOT EXISTS communications.messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 subject text NOT NULL, body text NOT NULL, channel text NOT NULL DEFAULT 'internal', status text NOT NULL DEFAULT 'draft',
 created_by uuid DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS resources.documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 title text NOT NULL, description text, storage_path text, category text, visibility text NOT NULL DEFAULT 'school',
 uploaded_by uuid DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS admin_service.requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 request_no text NOT NULL, title text NOT NULL, description text, requested_by uuid DEFAULT auth.uid(),
 status text NOT NULL DEFAULT 'open', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(school_id,request_no)
);
CREATE TABLE IF NOT EXISTS alumni.records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
 student_id uuid, full_name text NOT NULL, graduation_year smallint, email text, phone text, notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (school_id,student_id) REFERENCES people.students(school_id,id)
);

DO $$
DECLARE t record;
BEGIN
 FOR t IN SELECT n.nspname schema_name,c.relname table_name FROM pg_class c
 JOIN pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_attribute a ON a.attrelid=c.oid AND a.attname='school_id' AND a.attnum>0 AND NOT a.attisdropped
 WHERE c.relkind='r' AND n.nspname IN ('admission','discipline','library','transport','inventory','communications','resources','admin_service','alumni')
 LOOP
  EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',t.schema_name,t.table_name);
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO authenticated',t.schema_name);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON %I.%I TO authenticated',t.schema_name,t.table_name);
  EXECUTE format('CREATE POLICY tenant_member_manage ON %I.%I FOR ALL TO authenticated USING (private.is_school_member(school_id)) WITH CHECK (private.is_school_member(school_id))',t.schema_name,t.table_name);
 END LOOP;
END $$;