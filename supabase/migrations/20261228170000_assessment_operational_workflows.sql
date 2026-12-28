create table if not exists assessment.exam_remarks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  exam_id uuid not null,
  student_id uuid not null,
  remark text not null,
  is_published boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_remarks_text_check check (char_length(btrim(remark)) between 1 and 2000),
  constraint exam_remarks_exam_fk foreign key (school_id, exam_id)
    references assessment.exams(school_id, id) on delete cascade,
  constraint exam_remarks_student_fk foreign key (school_id, student_id)
    references people.students(school_id, id) on delete cascade,
  constraint exam_remarks_student_unique unique (school_id, exam_id, student_id)
);

create table if not exists assessment.exam_documents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  exam_id uuid,
  document_type text not null default 'other',
  title text not null,
  document_url text not null,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint exam_documents_type_check check (document_type in ('routine','question_paper','seating_plan','attendance_sheet','result_sheet','other')),
  constraint exam_documents_title_check check (char_length(btrim(title)) between 2 and 160),
  constraint exam_documents_url_check check (document_url ~ '^https?://'),
  constraint exam_documents_exam_fk foreign key (school_id, exam_id)
    references assessment.exams(school_id, id) on delete set null (exam_id)
);

create index if not exists exam_remarks_school_exam_idx
  on assessment.exam_remarks(school_id, exam_id, student_id);
create index if not exists exam_documents_school_exam_idx
  on assessment.exam_documents(school_id, exam_id, created_at desc);

alter table assessment.exam_remarks enable row level security;
alter table assessment.exam_documents enable row level security;

drop policy if exists exam_remarks_select on assessment.exam_remarks;
create policy exam_remarks_select on assessment.exam_remarks
  for select to authenticated
  using (private.has_school_table_permission(school_id, 'assessment', 'exam_remarks', 'view'));
drop policy if exists exam_remarks_insert on assessment.exam_remarks;
create policy exam_remarks_insert on assessment.exam_remarks
  for insert to authenticated
  with check (private.has_school_table_permission(school_id, 'assessment', 'exam_remarks', 'create'));
drop policy if exists exam_remarks_update on assessment.exam_remarks;
create policy exam_remarks_update on assessment.exam_remarks
  for update to authenticated
  using (private.has_school_table_permission(school_id, 'assessment', 'exam_remarks', 'update'))
  with check (private.has_school_table_permission(school_id, 'assessment', 'exam_remarks', 'update'));
drop policy if exists exam_remarks_delete on assessment.exam_remarks;
create policy exam_remarks_delete on assessment.exam_remarks
  for delete to authenticated
  using (private.has_school_table_permission(school_id, 'assessment', 'exam_remarks', 'delete'));

drop policy if exists exam_documents_select on assessment.exam_documents;
create policy exam_documents_select on assessment.exam_documents
  for select to authenticated
  using (private.has_school_table_permission(school_id, 'assessment', 'exam_documents', 'view'));
drop policy if exists exam_documents_insert on assessment.exam_documents;
create policy exam_documents_insert on assessment.exam_documents
  for insert to authenticated
  with check (private.has_school_table_permission(school_id, 'assessment', 'exam_documents', 'create'));
drop policy if exists exam_documents_update on assessment.exam_documents;
create policy exam_documents_update on assessment.exam_documents
  for update to authenticated
  using (private.has_school_table_permission(school_id, 'assessment', 'exam_documents', 'update'))
  with check (private.has_school_table_permission(school_id, 'assessment', 'exam_documents', 'update'));
drop policy if exists exam_documents_delete on assessment.exam_documents;
create policy exam_documents_delete on assessment.exam_documents
  for delete to authenticated
  using (private.has_school_table_permission(school_id, 'assessment', 'exam_documents', 'delete'));

grant select, insert, update, delete on assessment.exam_remarks, assessment.exam_documents to authenticated;
