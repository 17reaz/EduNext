create table people.student_card_templates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  name text not null,
  card_type text not null check (card_type in ('student_id','access')),
  layout jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id)
);
create unique index student_card_templates_one_default_per_type
  on people.student_card_templates (school_id, card_type) where is_default;

create table people.student_access_cards (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  template_id uuid,
  card_type text not null check (card_type in ('student_id','access')),
  card_number text not null,
  qr_token uuid not null default gen_random_uuid(),
  status text not null default 'active'
    check (status in ('active','suspended','lost','returned','expired','revoked')),
  issued_at timestamptz not null default now(),
  expires_at date,
  revoked_at timestamptz,
  notes text,
  issued_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_access_cards_student_fk
    foreign key (school_id, student_id) references people.students (school_id, id) on delete cascade,
  constraint student_access_cards_template_fk
    foreign key (school_id, template_id) references people.student_card_templates (school_id, id) on delete restrict,
  constraint student_access_cards_school_number_unique unique (school_id, card_number),
  constraint student_access_cards_school_qr_unique unique (school_id, qr_token)
);
create index student_access_cards_school_student_idx on people.student_access_cards (school_id, student_id, issued_at desc);
create index student_access_cards_school_status_idx on people.student_access_cards (school_id, status, card_type);
create unique index student_access_cards_one_active_per_type on people.student_access_cards (school_id, student_id, card_type) where status = 'active';

alter table people.student_card_templates enable row level security;
alter table people.student_access_cards enable row level security;
revoke all on people.student_card_templates from anon, authenticated;
revoke all on people.student_access_cards from anon, authenticated;
grant select, insert, update, delete on people.student_card_templates to authenticated;
grant select, insert, update, delete on people.student_access_cards to authenticated;

create policy student_card_templates_select on people.student_card_templates for select to authenticated
  using (private.has_school_permission(school_id, 'students.id_access_cards.view') or private.has_school_permission(school_id, 'students.manage.manage'));
create policy student_card_templates_insert on people.student_card_templates for insert to authenticated
  with check (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.create.create'));
create policy student_card_templates_update on people.student_card_templates for update to authenticated
  using (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.update.update'))
  with check (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.update.update'));
create policy student_card_templates_delete on people.student_card_templates for delete to authenticated
  using (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.delete.delete'));

create policy student_access_cards_select on people.student_access_cards for select to authenticated
  using (private.has_school_permission(school_id, 'students.id_access_cards.view') or private.has_school_permission(school_id, 'students.manage.manage'));
create policy student_access_cards_insert on people.student_access_cards for insert to authenticated
  with check (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.create.create'));
create policy student_access_cards_update on people.student_access_cards for update to authenticated
  using (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.update.update'))
  with check (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.update.update'));
create policy student_access_cards_delete on people.student_access_cards for delete to authenticated
  using (private.has_school_permission(school_id, 'students.manage.manage') or private.has_school_permission(school_id, 'students.delete.delete'));
