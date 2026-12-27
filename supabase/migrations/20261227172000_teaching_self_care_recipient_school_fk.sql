alter table communications.message_recipients
  add constraint message_recipients_school_id_fkey
  foreign key (school_id) references core.schools(id) on delete cascade;
