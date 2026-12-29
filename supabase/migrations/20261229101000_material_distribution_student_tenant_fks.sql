-- Enforce that material recipients belong to the same school as the request or issue.
alter table inventory.material_requests
  add constraint material_requests_school_student_fk
  foreign key (school_id,student_id) references people.students(school_id,id);
alter table inventory.material_distributions
  add constraint material_distributions_school_student_fk
  foreign key (school_id,student_id) references people.students(school_id,id);