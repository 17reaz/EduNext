create table if not exists assessment.grade_scales (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  letter_grade text not null,
  min_percentage numeric(5,2) not null,
  max_percentage numeric(5,2) not null,
  grade_point numeric(4,2) not null default 0,
  remarks text,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  constraint grade_scales_percentage_range check (min_percentage >= 0 and max_percentage <= 100 and min_percentage <= max_percentage),
  constraint grade_scales_grade_point check (grade_point >= 0 and grade_point <= 5),
  constraint grade_scales_school_letter_unique unique (school_id, letter_grade)
);
create table if not exists assessment.exam_routines (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  exam_id uuid not null,
  exam_subject_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  room text,
  invigilator_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  constraint exam_routines_time_check check (ends_at > starts_at),
  constraint exam_routines_exam_fk foreign key (school_id, exam_id) references assessment.exams(school_id,id) on delete cascade,
  constraint exam_routines_subject_fk foreign key (school_id, exam_subject_id) references assessment.exam_subjects(school_id,id) on delete cascade,
  constraint exam_routines_invigilator_fk foreign key (school_id, invigilator_id) references people.staff(school_id,id) on delete restrict
);
create index if not exists grade_scales_school_sort_idx on assessment.grade_scales(school_id, sort_order, min_percentage desc);
create index if not exists exam_routines_school_exam_idx on assessment.exam_routines(school_id, exam_id, starts_at);
alter table assessment.grade_scales enable row level security;
alter table assessment.exam_routines enable row level security;
drop policy if exists tenant_member_manage on assessment.grade_scales;
create policy tenant_member_manage on assessment.grade_scales for all to authenticated using (private.is_school_member(school_id)) with check (private.is_school_member(school_id));
drop policy if exists tenant_member_select on assessment.grade_scales;
create policy tenant_member_select on assessment.grade_scales for select to authenticated using (private.is_school_member(school_id));
drop policy if exists tenant_member_manage on assessment.exam_routines;
create policy tenant_member_manage on assessment.exam_routines for all to authenticated using (private.is_school_member(school_id)) with check (private.is_school_member(school_id));
drop policy if exists tenant_member_select on assessment.exam_routines;
create policy tenant_member_select on assessment.exam_routines for select to authenticated using (private.is_school_member(school_id));
grant select, insert, update, delete on assessment.grade_scales, assessment.exam_routines to authenticated;
