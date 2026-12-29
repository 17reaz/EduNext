create table if not exists resources.folders (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 120),
 parent_id uuid null,
 created_by uuid null references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 archived_at timestamptz null,
 constraint resource_folders_school_id_unique unique(school_id,id),
 constraint resource_folders_parent_fk foreign key(school_id,parent_id) references resources.folders(school_id,id) on delete restrict,
 constraint resource_folders_name_unique unique(school_id,parent_id,name)
);
alter table resources.documents add constraint resource_documents_school_id_unique unique(school_id,id);
alter table resources.documents add column if not exists folder_id uuid null;
alter table resources.documents add column if not exists file_name text null;
alter table resources.documents add column if not exists mime_type text null;
alter table resources.documents add column if not exists file_size bigint null check(file_size is null or file_size>=0);
alter table resources.documents add column if not exists version_no integer not null default 1 check(version_no>0);
alter table resources.documents add column if not exists updated_at timestamptz not null default now();
alter table resources.documents add column if not exists archived_at timestamptz null;
alter table resources.documents add column if not exists retention_until date null;
alter table resources.documents add constraint resource_documents_folder_fk foreign key(school_id,folder_id) references resources.folders(school_id,id) on delete restrict;
create index if not exists resources_documents_school_folder_idx on resources.documents(school_id,folder_id,created_at desc);
create index if not exists resources_documents_school_category_idx on resources.documents(school_id,category);
create table if not exists resources.document_versions (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null,
 document_id uuid not null,
 version_no integer not null check(version_no>0),
 storage_path text not null,
 file_name text not null,
 mime_type text,
 file_size bigint not null check(file_size>=0),
 uploaded_by uuid references auth.users(id) on delete set null,
 change_note text,
 created_at timestamptz not null default now(),
 constraint resource_document_versions_unique unique(school_id,document_id,version_no),
 constraint resource_document_versions_document_fk foreign key(school_id,document_id) references resources.documents(school_id,id) on delete cascade
);
create index if not exists resource_document_versions_document_idx on resources.document_versions(school_id,document_id,version_no desc);
create table if not exists resources.document_events (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 document_id uuid null,
 folder_id uuid null,
 event_type text not null check(event_type in ('uploaded','version_uploaded','downloaded','archived','restored','deleted','folder_created','folder_renamed')),
 actor_id uuid references auth.users(id) on delete set null,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists resource_document_events_school_created_idx on resources.document_events(school_id,created_at desc);
alter table resources.folders enable row level security;
alter table resources.document_versions enable row level security;
alter table resources.document_events enable row level security;
drop policy if exists resources_folders_select on resources.folders;
create policy resources_folders_select on resources.folders for select to authenticated using(private.has_school_table_permission(school_id,'resources','documents','view'));
drop policy if exists resources_folders_insert on resources.folders;
create policy resources_folders_insert on resources.folders for insert to authenticated with check(private.has_school_table_permission(school_id,'resources','documents','create') and created_by=auth.uid());
drop policy if exists resources_folders_update on resources.folders;
create policy resources_folders_update on resources.folders for update to authenticated using(private.has_school_table_permission(school_id,'resources','documents','update')) with check(private.has_school_table_permission(school_id,'resources','documents','update'));
drop policy if exists resources_folders_delete on resources.folders;
create policy resources_folders_delete on resources.folders for delete to authenticated using(private.has_school_table_permission(school_id,'resources','documents','delete') and not exists(select 1 from resources.documents d where d.school_id=folders.school_id and d.folder_id=folders.id and d.archived_at is null));
drop policy if exists resources_document_versions_select on resources.document_versions;
create policy resources_document_versions_select on resources.document_versions for select to authenticated using(private.has_school_table_permission(school_id,'resources','documents','view'));
drop policy if exists resources_document_versions_insert on resources.document_versions;
create policy resources_document_versions_insert on resources.document_versions for insert to authenticated with check(private.has_school_table_permission(school_id,'resources','documents','update') and uploaded_by=auth.uid());
drop policy if exists resources_document_events_select on resources.document_events;
create policy resources_document_events_select on resources.document_events for select to authenticated using(private.has_school_table_permission(school_id,'resources','documents','view'));
drop policy if exists resources_document_events_insert on resources.document_events;
create policy resources_document_events_insert on resources.document_events for insert to authenticated with check(actor_id=auth.uid() and private.has_school_table_permission(school_id,'resources','documents','view'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('school-resources','school-resources',false,20971520,array['application/pdf','image/png','image/jpeg','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/csv'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists school_resources_select on storage.objects;
create policy school_resources_select on storage.objects for select to authenticated using(bucket_id='school-resources' and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'resources','documents','view'));
drop policy if exists school_resources_insert on storage.objects;
create policy school_resources_insert on storage.objects for insert to authenticated with check(bucket_id='school-resources' and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'resources','documents','create'));
drop policy if exists school_resources_update on storage.objects;
create policy school_resources_update on storage.objects for update to authenticated using(bucket_id='school-resources' and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'resources','documents','update')) with check(bucket_id='school-resources' and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'resources','documents','update'));
drop policy if exists school_resources_delete on storage.objects;
create policy school_resources_delete on storage.objects for delete to authenticated using(bucket_id='school-resources' and private.has_school_table_permission(((storage.foldername(name))[1])::uuid,'resources','documents','delete'));
