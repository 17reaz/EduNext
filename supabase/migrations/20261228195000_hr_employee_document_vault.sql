-- Private HR employee document vault with school/staff-scoped object policies.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('hr-employee-documents','hr-employee-documents',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;

create table if not exists public.hr_employee_documents (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null,
 staff_id uuid not null,
 title text not null check(length(btrim(title)) between 2 and 160),
 document_type text not null,
 file_name text not null,
 content_type text not null check(content_type in ('application/pdf','image/jpeg','image/png')),
 file_size_bytes bigint not null check(file_size_bytes between 1 and 10485760),
 storage_path text not null unique,
 expires_at date,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now()
);
create index if not exists hr_employee_documents_staff_idx on public.hr_employee_documents(school_id,staff_id,created_at desc);
alter table public.hr_employee_documents enable row level security;
drop policy if exists hr_employee_documents_select on public.hr_employee_documents;
create policy hr_employee_documents_select on public.hr_employee_documents for select to authenticated
 using (private.has_school_permission(school_id,'hr.employees.view') or private.has_school_permission(school_id,'hr.manage.manage')
  or exists(select 1 from people.staff s where s.id=hr_employee_documents.staff_id and s.school_id=hr_employee_documents.school_id and s.user_id=auth.uid()));
drop policy if exists hr_employee_documents_insert on public.hr_employee_documents;
create policy hr_employee_documents_insert on public.hr_employee_documents for insert to authenticated
 with check ((private.has_school_permission(school_id,'hr.manage.manage') or exists(select 1 from people.staff s where s.id=hr_employee_documents.staff_id and s.school_id=hr_employee_documents.school_id and s.user_id=auth.uid()))
  and created_by=auth.uid());
drop policy if exists hr_employee_documents_delete on public.hr_employee_documents;
create policy hr_employee_documents_delete on public.hr_employee_documents for delete to authenticated
 using (private.has_school_permission(school_id,'hr.manage.manage'));

drop policy if exists hr_employee_documents_object_select on storage.objects;
create policy hr_employee_documents_object_select on storage.objects for select to authenticated
 using (bucket_id='hr-employee-documents' and (
  private.has_school_permission((split_part(name,'/',1))::uuid,'hr.manage.manage')
  or exists(select 1 from people.staff s where s.school_id=(split_part(name,'/',1))::uuid and s.id=(split_part(name,'/',2))::uuid and s.user_id=auth.uid())
 ));
drop policy if exists hr_employee_documents_object_insert on storage.objects;
create policy hr_employee_documents_object_insert on storage.objects for insert to authenticated
 with check (bucket_id='hr-employee-documents' and array_length(string_to_array(name,'/'),1)=3 and (
  private.has_school_permission((split_part(name,'/',1))::uuid,'hr.manage.manage')
  or exists(select 1 from people.staff s where s.school_id=(split_part(name,'/',1))::uuid and s.id=(split_part(name,'/',2))::uuid and s.user_id=auth.uid())
 ));
drop policy if exists hr_employee_documents_object_delete on storage.objects;
create policy hr_employee_documents_object_delete on storage.objects for delete to authenticated
 using (bucket_id='hr-employee-documents' and private.has_school_permission((split_part(name,'/',1))::uuid,'hr.manage.manage'));
commit;
