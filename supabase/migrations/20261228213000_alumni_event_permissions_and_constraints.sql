alter table alumni.event_registrations drop constraint if exists event_registrations_school_id_alumni_id_fkey;
alter table alumni.event_registrations add constraint event_registrations_school_id_alumni_id_fkey
 foreign key(school_id,alumni_id) references alumni.records(school_id,id) on delete set null (alumni_id);
create unique index if not exists alumni_event_registrations_event_phone_key
 on alumni.event_registrations(event_id,phone) where phone is not null;
insert into identity.permissions(permission_key,description) values
 ('alumni.records.view','View alumni directory and records'),
 ('alumni.events.manage','Manage alumni events and registrations')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where p.permission_key in ('alumni.records.view','alumni.events.manage')
and r.name in ('Owner','Admin','Principal')
on conflict do nothing;
