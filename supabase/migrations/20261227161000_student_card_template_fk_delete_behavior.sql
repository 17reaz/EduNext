-- Composite foreign keys include school_id; avoid ON DELETE SET NULL because
-- PostgreSQL would also null the non-null tenant key.
alter table people.student_access_cards drop constraint if exists student_access_cards_template_fk;
alter table people.student_access_cards
  add constraint student_access_cards_template_fk
  foreign key (school_id, template_id)
  references people.student_card_templates (school_id, id)
  on delete restrict;
