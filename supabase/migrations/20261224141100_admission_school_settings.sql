create table if not exists admission.school_settings(
 school_id uuid primary key references core.schools(id) on delete cascade,
 admission_open boolean not null default true,
 application_fee numeric(12,2) not null default 0 check(application_fee>=0),
 academic_session_id uuid,
 instructions text,
 updated_at timestamptz not null default now(),
 foreign key(school_id,academic_session_id) references academics.academic_sessions(school_id,id)
);
alter table admission.school_settings enable row level security;
grant select,insert,update,delete on admission.school_settings to authenticated;
drop policy if exists tenant_member_manage on admission.school_settings;
create policy tenant_member_manage on admission.school_settings for all to authenticated using(private.is_school_member(school_id)) with check(private.is_school_member(school_id));
insert into admission.school_settings(school_id) select id from core.schools on conflict(school_id) do nothing;