alter table people.students
  add column if not exists phone text,
  add column if not exists email text,
  add column if not exists blood_group text,
  add column if not exists photo_path text,
  add column if not exists present_address text,
  add column if not exists permanent_address text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text,
  add column if not exists previous_school text,
  add column if not exists notes text;

create table if not exists people.student_documents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  document_type text not null,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  file_size bigint,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint student_documents_student_fk foreign key (school_id, student_id)
    references people.students(school_id, id) on delete cascade,
  constraint student_documents_type_check check (length(btrim(document_type)) between 1 and 60),
  constraint student_documents_path_unique unique (school_id, storage_path)
);
create index if not exists student_documents_student_idx
  on people.student_documents(school_id, student_id, created_at desc);
alter table people.student_documents enable row level security;
drop policy if exists student_documents_member_select on people.student_documents;
create policy student_documents_member_select on people.student_documents
  for select to authenticated using (private.is_school_member(school_id));
drop policy if exists student_documents_member_insert on people.student_documents;
create policy student_documents_member_insert on people.student_documents
  for insert to authenticated with check (
    private.has_school_permission(school_id, 'students.update')
    and uploaded_by = (select auth.uid())
  );
drop policy if exists student_documents_member_delete on people.student_documents;
create policy student_documents_member_delete on people.student_documents
  for delete to authenticated using (private.has_school_permission(school_id, 'students.update'));

insert into identity.permissions(permission_key, description)
values ('students.update','Update student profiles, guardians and documents')
on conflict (permission_key) do update set description = excluded.description;
insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id from identity.roles r cross join identity.permissions p
where lower(r.name) in ('owner','admin','staff') and p.permission_key='students.update'
on conflict (role_id, permission_id) do nothing;
