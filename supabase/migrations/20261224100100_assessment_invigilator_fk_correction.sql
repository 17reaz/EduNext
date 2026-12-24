alter table assessment.exam_routines drop constraint if exists exam_routines_invigilator_fk;
alter table assessment.exam_routines add constraint exam_routines_invigilator_fk
foreign key (school_id, invigilator_id) references people.staff(school_id,id) on delete restrict;
