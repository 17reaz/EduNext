-- Discipline module: incidents, student inspections and parent contact history.
ALTER TABLE discipline.incidents
  ADD COLUMN IF NOT EXISTS severity text NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS witnesses text,
  ADD COLUMN IF NOT EXISTS reported_by uuid DEFAULT auth.uid(),
  ADD COLUMN IF NOT EXISTS resolution_notes text,
  ADD COLUMN IF NOT EXISTS resolved_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE discipline.incidents ADD CONSTRAINT incidents_school_id_id_key UNIQUE (school_id,id);
UPDATE discipline.incidents SET status = CASE
  WHEN lower(status) IN ('under_review','in_review','investigating','in progress') THEN 'under_review'
  WHEN lower(status) IN ('resolved','closed') THEN lower(status) ELSE 'open' END
WHERE status NOT IN ('open','under_review','resolved','closed');
UPDATE discipline.incidents SET severity='medium'
WHERE severity NOT IN ('low','medium','high','critical') OR severity IS NULL;
ALTER TABLE discipline.incidents
  ADD CONSTRAINT incidents_status_check CHECK (status IN ('open','under_review','resolved','closed')),
  ADD CONSTRAINT incidents_severity_check CHECK (severity IN ('low','medium','high','critical')),
  ADD CONSTRAINT incidents_category_nonempty CHECK (length(btrim(category)) > 0),
  ADD CONSTRAINT incidents_description_nonempty CHECK (length(btrim(description)) > 0);

CREATE TABLE discipline.student_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL, inspection_date date NOT NULL DEFAULT CURRENT_DATE, inspection_type text NOT NULL DEFAULT 'weekly',
  bag_status text NOT NULL DEFAULT 'pass' CHECK (bag_status IN ('pass','issue','not_checked')),
  uniform_status text NOT NULL DEFAULT 'pass' CHECK (uniform_status IN ('pass','issue','not_checked')),
  id_card_status text NOT NULL DEFAULT 'pass' CHECK (id_card_status IN ('pass','issue','not_checked')),
  grooming_status text NOT NULL DEFAULT 'pass' CHECK (grooming_status IN ('pass','issue','not_checked')),
  findings text, action_taken text, follow_up_date date,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','follow_up','closed')),
  inspected_by uuid DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id,id), FOREIGN KEY (school_id,student_id) REFERENCES people.students(school_id,id)
);
CREATE TABLE discipline.parent_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES core.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL, incident_id uuid, contacted_at timestamptz NOT NULL DEFAULT now(),
  contact_method text NOT NULL CHECK (contact_method IN ('phone','sms','email','meeting','in_person','other')),
  contact_person text NOT NULL, outcome text NOT NULL DEFAULT 'contacted'
    CHECK (outcome IN ('contacted','no_answer','message_left','meeting_scheduled','follow_up_required')),
  notes text, follow_up_date date, contacted_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (school_id,student_id) REFERENCES people.students(school_id,id),
  FOREIGN KEY (school_id,incident_id) REFERENCES discipline.incidents(school_id,id)
);
CREATE INDEX student_inspections_school_date_idx ON discipline.student_inspections(school_id,inspection_date DESC);
CREATE INDEX student_inspections_school_student_idx ON discipline.student_inspections(school_id,student_id,inspection_date DESC);
CREATE INDEX parent_contacts_school_contacted_idx ON discipline.parent_contacts(school_id,contacted_at DESC);
CREATE INDEX parent_contacts_school_student_idx ON discipline.parent_contacts(school_id,student_id,contacted_at DESC);
CREATE INDEX incidents_school_status_date_idx ON discipline.incidents(school_id,status,incident_date DESC);

ALTER TABLE discipline.student_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE discipline.parent_contacts ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA discipline TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON discipline.incidents,discipline.student_inspections,discipline.parent_contacts TO authenticated;

CREATE POLICY discipline_inspections_select ON discipline.student_inspections FOR SELECT TO authenticated
USING (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.weekly_bag_uniform_check.view') OR private.has_school_permission(school_id,'discipline.manage.manage')));
CREATE POLICY discipline_inspections_insert ON discipline.student_inspections FOR INSERT TO authenticated
WITH CHECK (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.weekly_bag_uniform_check.create.create') OR private.has_school_permission(school_id,'discipline.manage.manage')));
CREATE POLICY discipline_inspections_update ON discipline.student_inspections FOR UPDATE TO authenticated
USING (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.weekly_bag_uniform_check.update.update') OR private.has_school_permission(school_id,'discipline.manage.manage')))
WITH CHECK (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.weekly_bag_uniform_check.update.update') OR private.has_school_permission(school_id,'discipline.manage.manage')));
CREATE POLICY discipline_inspections_delete ON discipline.student_inspections FOR DELETE TO authenticated
USING (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.weekly_bag_uniform_check.delete.delete') OR private.has_school_permission(school_id,'discipline.manage.manage')));

CREATE POLICY discipline_parent_contacts_select ON discipline.parent_contacts FOR SELECT TO authenticated
USING (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.parent_communications.view') OR private.has_school_permission(school_id,'discipline.manage.manage')));
CREATE POLICY discipline_parent_contacts_insert ON discipline.parent_contacts FOR INSERT TO authenticated
WITH CHECK (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.parent_communications.create.create') OR private.has_school_permission(school_id,'discipline.manage.manage')));
CREATE POLICY discipline_parent_contacts_update ON discipline.parent_contacts FOR UPDATE TO authenticated
USING (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.parent_communications.update.update') OR private.has_school_permission(school_id,'discipline.manage.manage')))
WITH CHECK (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.parent_communications.update.update') OR private.has_school_permission(school_id,'discipline.manage.manage')));
CREATE POLICY discipline_parent_contacts_delete ON discipline.parent_contacts FOR DELETE TO authenticated
USING (private.is_school_member(school_id) AND (private.has_school_permission(school_id,'discipline.parent_communications.delete.delete') OR private.has_school_permission(school_id,'discipline.manage.manage')));

COMMENT ON TABLE discipline.student_inspections IS 'School-scoped weekly student bag, uniform, ID-card and grooming inspections.';
COMMENT ON TABLE discipline.parent_contacts IS 'School-scoped history of parent/guardian contact and follow-up related to student discipline.';

-- Permit students to be selected as references from the three Discipline workflows.
DROP POLICY IF EXISTS discipline_student_reference_select ON people.students;
CREATE POLICY discipline_student_reference_select ON people.students
FOR SELECT TO authenticated
USING (
  private.is_school_member(school_id)
  AND (
    private.has_school_permission(school_id,'discipline.incident_reports.view')
    OR private.has_school_permission(school_id,'discipline.weekly_bag_uniform_check.view')
    OR private.has_school_permission(school_id,'discipline.parent_communications.view')
    OR private.has_school_permission(school_id,'discipline.manage.manage')
  )
);
