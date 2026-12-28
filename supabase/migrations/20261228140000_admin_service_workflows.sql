-- Complete the school-scoped Admin Service request, catalogue and collection workflows.
begin;

alter table admin_service.requests
  add column if not exists service_id uuid,
  add column if not exists requester_name text,
  add column if not exists requester_contact text,
  add column if not exists requested_for text not null default 'other',
  add column if not exists priority text not null default 'normal',
  add column if not exists due_date date,
  add column if not exists fee_amount numeric(12,2) not null default 0,
  add column if not exists assigned_to uuid,
  add column if not exists completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table admin_service.requests
  add constraint admin_service_requests_school_id_id_key unique (school_id,id),
  add constraint admin_service_requests_requested_for_check
    check (requested_for in ('student','parent','staff','visitor','other')),
  add constraint admin_service_requests_priority_check
    check (priority in ('low','normal','high','urgent')),
  add constraint admin_service_requests_fee_amount_check check (fee_amount >= 0),
  add constraint admin_service_requests_status_check
    check (status in ('open','in_progress','waiting','completed','rejected','cancelled','closed'));

create table if not exists admin_service.service_catalogue (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  service_code text not null,
  name text not null,
  description text,
  category text not null default 'General',
  default_fee numeric(12,2) not null default 0 check (default_fee >= 0),
  requires_approval boolean not null default false,
  estimated_days integer not null default 3 check (estimated_days between 0 and 365),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,service_code),
  unique (school_id,id)
);

alter table admin_service.requests
  add constraint admin_service_requests_service_fk
  foreign key (school_id,service_id)
  references admin_service.service_catalogue(school_id,id) on delete set null (service_id);

create table if not exists admin_service.collections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  request_id uuid not null,
  receipt_no text not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null default 'cash'
    check (payment_method in ('cash','bank_transfer','card','mobile_banking','cheque','other')),
  transaction_reference text,
  status text not null default 'collected'
    check (status in ('collected','void','refunded')),
  notes text,
  collected_by uuid default auth.uid() references auth.users(id) on delete set null,
  collected_at timestamptz not null default now(),
  reversed_by uuid references auth.users(id) on delete set null,
  reversed_at timestamptz,
  reversal_reason text,
  created_at timestamptz not null default now(),
  unique (school_id,receipt_no),
  foreign key (school_id,request_id)
    references admin_service.requests(school_id,id) on delete restrict
);

create table if not exists admin_service.request_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  request_id uuid not null,
  event_type text not null,
  from_status text,
  to_status text,
  note text,
  actor_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (school_id,request_id)
    references admin_service.requests(school_id,id) on delete cascade
);

create table if not exists admin_service.school_settings (
  school_id uuid primary key references core.schools(id) on delete cascade,
  settings jsonb not null default '{"allow_external_requesters":true,"default_priority":"normal","require_collection_before_completion":false}'::jsonb
    check (jsonb_typeof(settings) = 'object'),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_service_requests_school_status_idx
  on admin_service.requests(school_id,status,created_at desc);
create index if not exists admin_service_requests_school_due_idx
  on admin_service.requests(school_id,due_date) where due_date is not null;
create index if not exists admin_service_collections_school_request_idx
  on admin_service.collections(school_id,request_id,collected_at desc);
create index if not exists admin_service_events_school_request_idx
  on admin_service.request_events(school_id,request_id,created_at desc);
create index if not exists admin_service_catalogue_school_active_idx
  on admin_service.service_catalogue(school_id,is_active,name);

create or replace function admin_service.assign_request_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := to_char(current_date,'YYMM');
  v_next bigint;
begin
  if new.request_no is null or btrim(new.request_no) = '' then
    perform pg_advisory_xact_lock(hashtextextended(new.school_id::text,0));
    select coalesce(max(nullif(split_part(request_no,'-',3),'')::bigint),0)+1
      into v_next
      from admin_service.requests
      where school_id=new.school_id and request_no like 'AS-'||v_period||'-%';
    new.request_no := 'AS-'||v_period||'-'||lpad(v_next::text,5,'0');
  end if;
  return new;
end;
$$;

drop trigger if exists admin_service_request_number on admin_service.requests;
create trigger admin_service_request_number
before insert on admin_service.requests
for each row execute function admin_service.assign_request_number();

create or replace function admin_service.assign_receipt_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := to_char(current_date,'YYMM');
  v_next bigint;
begin
  if new.receipt_no is null or btrim(new.receipt_no) = '' then
    perform pg_advisory_xact_lock(hashtextextended(new.school_id::text||':receipt',0));
    select coalesce(max(nullif(split_part(receipt_no,'-',3),'')::bigint),0)+1
      into v_next
      from admin_service.collections
      where school_id=new.school_id and receipt_no like 'ASR-'||v_period||'-%';
    new.receipt_no := 'ASR-'||v_period||'-'||lpad(v_next::text,5,'0');
  end if;
  return new;
end;
$$;

drop trigger if exists admin_service_receipt_number on admin_service.collections;
create trigger admin_service_receipt_number
before insert on admin_service.collections
for each row execute function admin_service.assign_receipt_number();

create or replace function admin_service.record_request_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op='INSERT' then
    insert into admin_service.request_events(school_id,request_id,event_type,to_status,note,actor_id)
    values(new.school_id,new.id,'created',new.status,'Service request created',auth.uid());
    return new;
  end if;

  if old.status is distinct from new.status then
    insert into admin_service.request_events(school_id,request_id,event_type,from_status,to_status,note,actor_id)
    values(new.school_id,new.id,'status_changed',old.status,new.status,'Request status updated',auth.uid());
  elsif old.assigned_to is distinct from new.assigned_to then
    insert into admin_service.request_events(school_id,request_id,event_type,note,actor_id)
    values(new.school_id,new.id,'assignment_changed','Request assignment updated',auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists admin_service_request_events on admin_service.requests;
create trigger admin_service_request_events
after insert or update on admin_service.requests
for each row execute function admin_service.record_request_event();

create or replace function admin_service.record_collection_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into admin_service.request_events(school_id,request_id,event_type,note,actor_id)
  values(new.school_id,new.request_id,
    case when tg_op='INSERT' then 'collection_recorded' else 'collection_updated' end,
    case when tg_op='INSERT' then 'Receipt '||new.receipt_no||' recorded for '||new.amount::text
      else 'Receipt '||new.receipt_no||' status: '||new.status end,
    auth.uid());
  return new;
end;
$$;

drop trigger if exists admin_service_collection_events on admin_service.collections;
create trigger admin_service_collection_events
after insert or update on admin_service.collections
for each row execute function admin_service.record_collection_event();

alter table admin_service.service_catalogue enable row level security;
alter table admin_service.collections enable row level security;
alter table admin_service.request_events enable row level security;
alter table admin_service.school_settings enable row level security;

grant usage on schema admin_service to authenticated;
grant select,insert,update,delete on admin_service.service_catalogue to authenticated;
grant select,insert,update,delete on admin_service.collections to authenticated;
grant select on admin_service.request_events to authenticated;
grant select,insert,update on admin_service.school_settings to authenticated;

drop policy if exists admin_service_catalogue_select on admin_service.service_catalogue;
create policy admin_service_catalogue_select on admin_service.service_catalogue
for select to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','view')
);
drop policy if exists admin_service_catalogue_insert on admin_service.service_catalogue;
create policy admin_service_catalogue_insert on admin_service.service_catalogue
for insert to authenticated with check (
  private.has_school_table_permission(school_id,'admin_service','requests','create')
);
drop policy if exists admin_service_catalogue_update on admin_service.service_catalogue;
create policy admin_service_catalogue_update on admin_service.service_catalogue
for update to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
) with check (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
);
drop policy if exists admin_service_catalogue_delete on admin_service.service_catalogue;
create policy admin_service_catalogue_delete on admin_service.service_catalogue
for delete to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','delete')
);

drop policy if exists admin_service_collections_select on admin_service.collections;
create policy admin_service_collections_select on admin_service.collections
for select to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','view')
);
drop policy if exists admin_service_collections_insert on admin_service.collections;
create policy admin_service_collections_insert on admin_service.collections
for insert to authenticated with check (
  private.has_school_table_permission(school_id,'admin_service','requests','create')
);
drop policy if exists admin_service_collections_update on admin_service.collections;
create policy admin_service_collections_update on admin_service.collections
for update to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
) with check (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
);

drop policy if exists admin_service_events_select on admin_service.request_events;
create policy admin_service_events_select on admin_service.request_events
for select to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','view')
);

drop policy if exists admin_service_settings_select on admin_service.school_settings;
create policy admin_service_settings_select on admin_service.school_settings
for select to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','view')
);
drop policy if exists admin_service_settings_insert on admin_service.school_settings;
create policy admin_service_settings_insert on admin_service.school_settings
for insert to authenticated with check (
  private.has_school_table_permission(school_id,'admin_service','requests','create')
);
drop policy if exists admin_service_settings_update on admin_service.school_settings;
create policy admin_service_settings_update on admin_service.school_settings
for update to authenticated using (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
) with check (
  private.has_school_table_permission(school_id,'admin_service','requests','update')
);

insert into admin_service.service_catalogue(school_id,service_code,name,description,category,default_fee,estimated_days)
select s.id,v.service_code,v.name,v.description,v.category,0,v.estimated_days
from core.schools s
cross join (values
  ('CERTIFICATE','Academic certificate','Issue an official school certificate.','Documents',3),
  ('TRANSCRIPT','Academic transcript','Prepare and issue an academic transcript.','Documents',5),
  ('BONAFIDE','Bonafide certificate','Issue a bonafide/student status certificate.','Documents',2),
  ('TRANSFER','Transfer certificate','Process a student transfer certificate.','Documents',5),
  ('ID_CARD','Replacement ID card','Issue a replacement student or staff ID card.','Identity',3),
  ('DUPLICATE','Duplicate document','Provide an authenticated duplicate of an existing document.','Documents',5),
  ('GENERAL','General administrative support','General office service or administrative assistance.','General',3)
) as v(service_code,name,description,category,estimated_days)
on conflict (school_id,service_code) do nothing;

insert into admin_service.school_settings(school_id)
select id from core.schools
on conflict (school_id) do nothing;

commit;
