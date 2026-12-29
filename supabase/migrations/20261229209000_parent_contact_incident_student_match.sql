-- Issue #136: enforce that a parent contact's incident belongs to the same student.
create unique index if not exists discipline_incidents_school_id_student_key
  on discipline.incidents (school_id, id, student_id);

alter table discipline.parent_contacts
  add constraint parent_contacts_incident_student_match_fk
  foreign key (school_id, incident_id, student_id)
  references discipline.incidents (school_id, id, student_id)
  on update restrict
  on delete restrict
  not valid;
