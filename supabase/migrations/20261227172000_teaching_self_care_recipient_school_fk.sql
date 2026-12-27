do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'message_recipients_school_id_fkey'
      and conrelid = 'communications.message_recipients'::regclass
  ) then
    alter table communications.message_recipients
      add constraint message_recipients_school_id_fkey
      foreign key (school_id) references core.schools(id) on delete cascade;
  end if;
end
$$;
