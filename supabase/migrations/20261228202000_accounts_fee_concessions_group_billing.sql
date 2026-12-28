-- Approved fee concessions and atomic group invoice issue.
create table if not exists finance.fee_concessions(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,
 invoice_id uuid not null,student_id uuid not null,requested_amount numeric(14,2) not null check(requested_amount>0),
 approved_amount numeric(14,2),reason text not null check(char_length(btrim(reason)) between 5 and 1000),
 status text not null default 'pending' check(status in('pending','approved','rejected')),review_note text,
 created_by uuid references auth.users(id) default auth.uid(),reviewed_by uuid references auth.users(id),reviewed_at timestamptz,
 created_at timestamptz not null default now(),unique(school_id,id),
 foreign key(school_id,invoice_id) references finance.fee_invoices(school_id,id),
 foreign key(school_id,student_id) references people.students(school_id,id)
);
create index if not exists finance_fee_concessions_status_idx on finance.fee_concessions(school_id,status,created_at desc);
alter table finance.fee_concessions enable row level security;
grant select,insert,update,delete on finance.fee_concessions to authenticated;
create policy finance_fee_concessions_select on finance.fee_concessions for select to authenticated using(private.has_school_table_permission(school_id,'finance','fee_concessions','view'));
create policy finance_fee_concessions_insert on finance.fee_concessions for insert to authenticated with check(private.has_school_table_permission(school_id,'finance','fee_concessions','create'));
create policy finance_fee_concessions_update on finance.fee_concessions for update to authenticated using(private.has_school_table_permission(school_id,'finance','fee_concessions','update')) with check(private.has_school_table_permission(school_id,'finance','fee_concessions','update'));
create policy finance_fee_concessions_delete on finance.fee_concessions for delete to authenticated using(private.has_school_table_permission(school_id,'finance','fee_concessions','delete'));
insert into identity.permissions(permission_key,description) select 'finance.fee_concessions.'||a,initcap(a)||' finance fee concessions' from (values('view'),('create'),('update'),('delete')) x(a) on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id) select distinct rp.role_id,p2.id from identity.role_permissions rp join identity.permissions p1 on p1.id=rp.permission_id and p1.permission_key='accounts.manage.manage' join identity.permissions p2 on p2.permission_key like 'finance.fee_concessions.%' on conflict do nothing;

create or replace function finance.create_group_fee_invoices(p_school_id uuid,p_student_ids uuid[],p_description text,p_amount numeric,p_discount numeric,p_due_date date)
returns integer language plpgsql security definer set search_path='' as $$
declare v_student uuid;v_number text;v_invoice uuid;v_count integer:=0;v_seq integer;v_month text:=to_char(current_date,'YYYYMM');
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','fee_invoices','create') or not private.has_school_table_permission(p_school_id,'finance','invoice_items','create') then raise exception 'Invoice creation permission required' using errcode='42501';end if;
 if coalesce(array_length(p_student_ids,1),0)<1 or array_length(p_student_ids,1)>500 or nullif(btrim(coalesce(p_description,'')),'') is null or coalesce(p_amount,0)<=0 or coalesce(p_discount,0)<0 or p_discount>=p_amount then raise exception 'Choose 1–500 students, a description and valid amount/discount' using errcode='22023';end if;
 if (select count(distinct x) from unnest(p_student_ids) x)<>(select count(*) from unnest(p_student_ids)) then raise exception 'Duplicate students are not allowed' using errcode='23505';end if;
 if exists(select 1 from unnest(p_student_ids) x where not exists(select 1 from people.students s where s.school_id=p_school_id and s.id=x)) then raise exception 'One or more students do not belong to this school' using errcode='23503';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||'group-invoice-'||v_month,0));
 select count(*)+1 into v_seq from finance.fee_invoices where school_id=p_school_id and invoice_number like 'GRP-'||v_month||'-%';
 foreach v_student in array p_student_ids loop
  v_number:='GRP-'||v_month||'-'||lpad(v_seq::text,6,'0');
  insert into finance.fee_invoices(school_id,student_id,invoice_number,invoice_date,due_date,subtotal,discount,total_amount,status)
  values(p_school_id,v_student,v_number,current_date,p_due_date,p_amount,p_discount,p_amount-p_discount,'unpaid') returning id into v_invoice;
  insert into finance.invoice_items(school_id,invoice_id,description,amount) values(p_school_id,v_invoice,btrim(p_description),p_amount);
  v_seq:=v_seq+1;v_count:=v_count+1;
 end loop;
 return v_count;
end $$;
revoke all on function finance.create_group_fee_invoices(uuid,uuid[],text,numeric,numeric,date) from public,anon;
grant execute on function finance.create_group_fee_invoices(uuid,uuid[],text,numeric,numeric,date) to authenticated;

create or replace function finance.review_fee_concession(p_school_id uuid,p_concession_id uuid,p_decision text,p_approved_amount numeric,p_review_note text)
returns void language plpgsql security definer set search_path='' as $$
declare r finance.fee_concessions%rowtype;i finance.fee_invoices%rowtype;paid numeric;balance numeric;ar_id uuid;income_id uuid;journal_id uuid;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','fee_concessions','update') then raise exception 'Concession review permission required' using errcode='42501';end if;
 if p_decision not in('approved','rejected') then raise exception 'Choose approve or reject' using errcode='22023';end if;
 select * into r from finance.fee_concessions where school_id=p_school_id and id=p_concession_id for update;
 if not found or r.status<>'pending' then raise exception 'Pending concession request not found' using errcode='P0002';end if;
 if p_decision='rejected' then
  if nullif(btrim(coalesce(p_review_note,'')),'') is null then raise exception 'A rejection reason is required' using errcode='22023';end if;
  update finance.fee_concessions set status='rejected',review_note=btrim(p_review_note),reviewed_by=auth.uid(),reviewed_at=now() where school_id=p_school_id and id=p_concession_id;return;
 end if;
 if coalesce(p_approved_amount,0)<=0 or p_approved_amount>r.requested_amount then raise exception 'Approved amount must be positive and cannot exceed requested amount' using errcode='22023';end if;
 select * into i from finance.fee_invoices where school_id=p_school_id and id=r.invoice_id for update;
 if not found then raise exception 'Invoice not found' using errcode='P0002';end if;
 select coalesce(sum(pa.amount),0) into paid from finance.payment_allocations pa where pa.school_id=p_school_id and pa.invoice_id=i.id;
 balance:=i.total_amount-paid;
 if p_approved_amount>balance or p_approved_amount>i.subtotal-i.discount then raise exception 'Concession exceeds unpaid balance or remaining invoice value' using errcode='23514';end if;
 select id into ar_id from finance.chart_of_accounts where school_id=p_school_id and code='1100' and is_active;
 select id into income_id from finance.chart_of_accounts where school_id=p_school_id and code='4000' and is_active;
 journal_id:=finance.create_journal_entry(p_school_id,current_date,'journal','CONCESSION-'||r.id::text,'Approved fee concession for '||i.invoice_number,
  jsonb_build_array(jsonb_build_object('account_id',income_id,'description','Fee concession','debit',p_approved_amount,'credit',0),jsonb_build_object('account_id',ar_id,'description','Reduce student receivable','debit',0,'credit',p_approved_amount)));
 perform finance.post_journal_entry(p_school_id,journal_id);
 update finance.fee_invoices set discount=discount+p_approved_amount,total_amount=total_amount-p_approved_amount,status=case when total_amount-p_approved_amount<=paid then 'paid' when paid>0 then 'partial' else 'unpaid' end where school_id=p_school_id and id=i.id;
 update finance.fee_concessions set status='approved',approved_amount=p_approved_amount,review_note=nullif(btrim(coalesce(p_review_note,'')),''),reviewed_by=auth.uid(),reviewed_at=now() where school_id=p_school_id and id=p_concession_id;
end $$;
revoke all on function finance.review_fee_concession(uuid,uuid,text,numeric,text) from public,anon;
grant execute on function finance.review_fee_concession(uuid,uuid,text,numeric,text) to authenticated;