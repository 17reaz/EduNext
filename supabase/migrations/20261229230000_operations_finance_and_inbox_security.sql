-- Security and missing Operations persistence objects for issues #251, #252, #214 and #215.
begin;

-- #251: remove the permissive tenant-wide policy. Private messages are visible
-- only to their sender, recipient, or users explicitly granted message-view access.
drop policy if exists tenant_member_manage on communications.messages;
drop policy if exists staff_inbox_message_read on communications.messages;
create policy staff_inbox_message_read on communications.messages
for select to authenticated
using (
  created_by = (select auth.uid())
  or private.has_school_table_permission(school_id, 'communications', 'messages', 'view')
  or exists (
    select 1
    from communications.message_recipients r
    where r.message_id = messages.id
      and r.school_id = messages.school_id
      and r.recipient_user_id = (select auth.uid())
  )
);

-- #252: recipients may change only read_at. Keep the row's school, message,
-- and recipient identity immutable and validate the recipient/message pairing.
revoke update on communications.message_recipients from authenticated;
grant update (read_at) on communications.message_recipients to authenticated;
drop policy if exists staff_inbox_mark_read on communications.message_recipients;
create policy staff_inbox_mark_read on communications.message_recipients
for update to authenticated
using (
  recipient_user_id = (select auth.uid())
  and exists (
    select 1 from communications.messages m
    where m.id = message_recipients.message_id
      and m.school_id = message_recipients.school_id
  )
)
with check (
  recipient_user_id = (select auth.uid())
  and exists (
    select 1 from communications.messages m
    where m.id = message_recipients.message_id
      and m.school_id = message_recipients.school_id
  )
);

-- #215: attendance persistence used by school-operations-api.ts.
create schema if not exists operations;
create table if not exists operations.attendance_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  session_id uuid not null,
  attendance_date date not null,
  status text not null check (status in ('present','absent','late','leave')),
  recorded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,student_id,session_id,attendance_date),
  foreign key (school_id,student_id) references people.students(school_id,id) on delete cascade,
  foreign key (school_id,session_id) references academics.academic_sessions(school_id,id) on delete cascade
);
create index if not exists operations_attendance_school_date_idx
  on operations.attendance_records(school_id,session_id,attendance_date);
alter table operations.attendance_records enable row level security;
grant usage on schema operations to authenticated;
grant select, insert, update, delete on operations.attendance_records to authenticated;
drop policy if exists operations_attendance_select on operations.attendance_records;
create policy operations_attendance_select on operations.attendance_records
for select to authenticated
using (private.has_school_table_permission(school_id,'operations','attendance_records','view'));
drop policy if exists operations_attendance_insert on operations.attendance_records;
create policy operations_attendance_insert on operations.attendance_records
for insert to authenticated
with check (private.has_school_permission(school_id,'students.take_attendance.view'));
drop policy if exists operations_attendance_update on operations.attendance_records;
create policy operations_attendance_update on operations.attendance_records
for update to authenticated
using (private.has_school_permission(school_id,'students.take_attendance.view'))
with check (private.has_school_permission(school_id,'students.take_attendance.view'));
drop policy if exists operations_attendance_delete on operations.attendance_records;
create policy operations_attendance_delete on operations.attendance_records
for delete to authenticated
using (private.has_school_permission(school_id,'students.manage.manage'));

create or replace function operations.save_attendance_batch(
  p_school_id uuid, p_session_id uuid, p_attendance_date date, p_records jsonb
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_record jsonb; v_count integer := 0; v_student_id uuid; v_status text;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'students.take_attendance.view') then
    raise exception 'Attendance permission required' using errcode='42501';
  end if;
  if p_attendance_date is null or jsonb_typeof(p_records) <> 'array' then
    raise exception 'Attendance date and records are required' using errcode='22023';
  end if;
  if not exists(select 1 from academics.academic_sessions s where s.school_id=p_school_id and s.id=p_session_id) then
    raise exception 'Academic session not found in this school' using errcode='23503';
  end if;
  for v_record in select value from jsonb_array_elements(p_records) loop
    v_student_id := (v_record->>'student_id')::uuid;
    v_status := v_record->>'status';
    if v_status not in ('present','absent','late','leave') then
      raise exception 'Invalid attendance status' using errcode='22023';
    end if;
    if not exists(select 1 from people.student_enrollments e
      where e.school_id=p_school_id and e.student_id=v_student_id
        and e.session_id=p_session_id and e.enrollment_status='active') then
      raise exception 'Student is not actively enrolled in this school session' using errcode='23503';
    end if;
    insert into operations.attendance_records(school_id,student_id,session_id,attendance_date,status,recorded_by)
    values(p_school_id,v_student_id,p_session_id,p_attendance_date,v_status,auth.uid())
    on conflict(school_id,student_id,session_id,attendance_date)
    do update set status=excluded.status,recorded_by=excluded.recorded_by,updated_at=now();
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function operations.save_attendance_batch(uuid,uuid,date,jsonb) from public,anon;
grant execute on function operations.save_attendance_batch(uuid,uuid,date,jsonb) to authenticated;

-- #214: fee/payment/expense tables used by school-operations-api.ts.
create table if not exists finance.fee_categories (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique(school_id,id),
  unique(school_id,name)
);
create table if not exists finance.fee_structures (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  fee_category_id uuid not null,
  class_id uuid not null,
  amount numeric(14,2) not null check(amount>=0),
  created_at timestamptz not null default now(),
  unique(school_id,id),
  unique(school_id,fee_category_id,class_id),
  foreign key(school_id,fee_category_id) references finance.fee_categories(school_id,id) on delete cascade,
  foreign key(school_id,class_id) references academics.classes(school_id,id)
);
create table if not exists finance.fee_invoices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  invoice_number text not null,
  invoice_date date not null default current_date,
  due_date date,
  subtotal numeric(14,2) not null check(subtotal>=0),
  discount numeric(14,2) not null default 0 check(discount>=0),
  total_amount numeric(14,2) not null check(total_amount>=0),
  paid_amount numeric(14,2) not null default 0 check(paid_amount>=0),
  status text not null default 'unpaid' check(status in('unpaid','partial','paid','void')),
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  unique(school_id,id),
  unique(school_id,invoice_number),
  foreign key(school_id,student_id) references people.students(school_id,id),
  check(discount<=subtotal),
  check(total_amount=subtotal-discount),
  check(paid_amount<=total_amount)
);
create table if not exists finance.invoice_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  invoice_id uuid not null,
  description text not null,
  quantity numeric(12,2) not null default 1 check(quantity>0),
  unit_amount numeric(14,2) not null check(unit_amount>=0),
  line_total numeric(14,2) not null check(line_total>=0),
  created_at timestamptz not null default now(),
  foreign key(school_id,invoice_id) references finance.fee_invoices(school_id,id) on delete cascade
);
create table if not exists finance.payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  student_id uuid not null,
  amount numeric(14,2) not null check(amount>0),
  payment_date date not null default current_date,
  payment_method text,
  transaction_reference text,
  status text not null default 'completed' check(status in('pending','completed','void','refunded')),
  recorded_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  unique(school_id,id),
  foreign key(school_id,student_id) references people.students(school_id,id)
);
create unique index if not exists finance_payment_reference_unique
  on finance.payments(school_id,transaction_reference)
  where transaction_reference is not null and transaction_reference<>'';
create table if not exists finance.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  payment_id uuid not null,
  invoice_id uuid not null,
  amount numeric(14,2) not null check(amount>0),
  created_at timestamptz not null default now(),
  unique(school_id,payment_id,invoice_id),
  foreign key(school_id,payment_id) references finance.payments(school_id,id) on delete cascade,
  foreign key(school_id,invoice_id) references finance.fee_invoices(school_id,id)
);
create table if not exists finance.expenses (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  description text not null,
  amount numeric(14,2) not null check(amount>=0),
  expense_date date not null default current_date,
  category text,
  reference text,
  recorded_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  unique(school_id,id)
);

do $$
declare t text;
begin
  foreach t in array array['fee_categories','fee_structures','fee_invoices','invoice_items','payments','payment_allocations','expenses'] loop
    execute format('alter table finance.%I enable row level security',t);
    execute format('grant select,insert,update,delete on finance.%I to authenticated',t);
    execute format('drop policy if exists finance_ops_%I_select on finance.%I',t,t);
    execute format('create policy finance_ops_%I_select on finance.%I for select to authenticated using(private.has_school_table_permission(school_id,''finance'',''%s'',''view''))',t,t,t);
    execute format('drop policy if exists finance_ops_%I_insert on finance.%I',t,t);
    execute format('create policy finance_ops_%I_insert on finance.%I for insert to authenticated with check(private.has_school_table_permission(school_id,''finance'',''%s'',''create''))',t,t,t);
    execute format('drop policy if exists finance_ops_%I_update on finance.%I',t,t);
    execute format('create policy finance_ops_%I_update on finance.%I for update to authenticated using(private.has_school_table_permission(school_id,''finance'',''%s'',''update'')) with check(private.has_school_table_permission(school_id,''finance'',''%s'',''update''))',t,t,t,t);
    execute format('drop policy if exists finance_ops_%I_delete on finance.%I',t,t);
    execute format('create policy finance_ops_%I_delete on finance.%I for delete to authenticated using(private.has_school_table_permission(school_id,''finance'',''%s'',''delete''))',t,t,t);
  end loop;
end $$;

create or replace function finance.create_fee_invoice_with_item(
  p_school_id uuid,p_student_id uuid,p_description text,p_subtotal numeric,p_discount numeric,p_due_date date
) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_invoice_id uuid; v_invoice_no text;
begin
  if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','fee_invoices','create') then
    raise exception 'Fee invoice creation permission required' using errcode='42501';
  end if;
  if nullif(btrim(coalesce(p_description,'')),'') is null or p_subtotal<0 or p_discount<0 or p_discount>p_subtotal then
    raise exception 'Invalid invoice description or amounts' using errcode='22023';
  end if;
  if not exists(select 1 from people.students where school_id=p_school_id and id=p_student_id) then
    raise exception 'Student not found in this school' using errcode='23503';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||to_char(current_date,'YYYYMM'),1));
  select 'INV-'||to_char(current_date,'YYYYMM')||'-'||lpad((count(*)+1)::text,6,'0')
    into v_invoice_no from finance.fee_invoices
    where school_id=p_school_id and to_char(invoice_date,'YYYYMM')=to_char(current_date,'YYYYMM');
  insert into finance.fee_invoices(school_id,student_id,invoice_number,due_date,subtotal,discount,total_amount)
    values(p_school_id,p_student_id,v_invoice_no,p_due_date,p_subtotal,p_discount,p_subtotal-p_discount)
    returning id into v_invoice_id;
  insert into finance.invoice_items(school_id,invoice_id,description,quantity,unit_amount,line_total)
    values(p_school_id,v_invoice_id,btrim(p_description),1,p_subtotal,p_subtotal);
  return v_invoice_id;
end;
$$;
revoke all on function finance.create_fee_invoice_with_item(uuid,uuid,text,numeric,numeric,date) from public,anon;
grant execute on function finance.create_fee_invoice_with_item(uuid,uuid,text,numeric,numeric,date) to authenticated;

create or replace function finance.record_fee_payment_atomic(
  p_school_id uuid,p_student_id uuid,p_invoice_id uuid,p_amount numeric,p_method text,p_reference text
) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_invoice finance.fee_invoices%rowtype; v_payment_id uuid;
begin
  if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','payments','create') then
    raise exception 'Payment recording permission required' using errcode='42501';
  end if;
  if p_amount is null or p_amount<=0 then raise exception 'Payment amount must be positive' using errcode='22023'; end if;
  select * into v_invoice from finance.fee_invoices
    where school_id=p_school_id and id=p_invoice_id and student_id=p_student_id for update;
  if not found or v_invoice.status='void' then raise exception 'Open invoice not found for this student' using errcode='P0002'; end if;
  if p_amount>v_invoice.total_amount-v_invoice.paid_amount then raise exception 'Payment exceeds the outstanding invoice balance' using errcode='23514'; end if;
  insert into finance.payments(school_id,student_id,amount,payment_method,transaction_reference,recorded_by)
    values(p_school_id,p_student_id,p_amount,nullif(btrim(coalesce(p_method,'')),''),nullif(btrim(coalesce(p_reference,'')),''),auth.uid())
    returning id into v_payment_id;
  insert into finance.payment_allocations(school_id,payment_id,invoice_id,amount)
    values(p_school_id,v_payment_id,p_invoice_id,p_amount);
  update finance.fee_invoices
    set paid_amount=paid_amount+p_amount,
        status=case when paid_amount+p_amount>=total_amount then 'paid' else 'partial' end
    where school_id=p_school_id and id=p_invoice_id;
  return v_payment_id;
end;
$$;
revoke all on function finance.record_fee_payment_atomic(uuid,uuid,uuid,numeric,text,text) from public,anon;
grant execute on function finance.record_fee_payment_atomic(uuid,uuid,uuid,numeric,text,text) to authenticated;

commit;
