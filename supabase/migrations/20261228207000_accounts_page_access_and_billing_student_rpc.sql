create or replace function finance.list_billing_students(p_school_id uuid)
returns table(id uuid,student_code text,first_name text,last_name text,status text)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not (private.has_school_permission(p_school_id,'accounts.manage.manage') or private.has_school_permission(p_school_id,'accounts.group_invoices.view') or private.has_school_permission(p_school_id,'accounts.fee_concessions.view')) then raise exception 'Billing student lookup permission required' using errcode='42501';end if;
 return query select s.id,s.student_code,s.first_name,s.last_name,s.status from people.students s where s.school_id=p_school_id order by s.first_name,s.last_name limit 1000;
end $$;
revoke all on function finance.list_billing_students(uuid) from public,anon;
grant execute on function finance.list_billing_students(uuid) to authenticated;
insert into identity.permissions(permission_key,description) values
('accounts.chart_of_accounts.create','Create chart of accounts entries'),('accounts.bank_cash.create','Create bank and cash accounts'),
('accounts.reconciliation.update','Reconcile bank statement lines'),('accounts.fee_setup.create','Create fee categories and fee structures'),
('accounts.invoices.create','Create student invoices'),('accounts.group_invoices.create','Issue group invoices'),
('accounts.fee_concessions.create','Request fee concessions'),('accounts.fee_concessions.update','Review fee concessions')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id from identity.role_permissions source join identity.permissions src on src.id=source.permission_id and src.permission_key='accounts.manage.manage'
join identity.permissions target on target.permission_key in('accounts.chart_of_accounts.create','accounts.bank_cash.create','accounts.reconciliation.update','accounts.fee_setup.create','accounts.invoices.create','accounts.group_invoices.create','accounts.fee_concessions.create','accounts.fee_concessions.update') on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id) select distinct rp.role_id,target.id from identity.role_permissions rp join identity.permissions source on source.id=rp.permission_id join identity.permissions target on target.permission_key='accounts.chart_of_accounts.view' where source.permission_key in('accounts.vouchers.view','accounts.reports.view','accounts.bank_cash.view','accounts.reconciliation.view') on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id) select distinct rp.role_id,target.id from identity.role_permissions rp join identity.permissions source on source.id=rp.permission_id join identity.permissions target on target.permission_key='accounts.vouchers.view' where source.permission_key in('accounts.reports.view','accounts.reconciliation.view') on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id) select distinct rp.role_id,target.id from identity.role_permissions rp join identity.permissions source on source.id=rp.permission_id join identity.permissions target on target.permission_key='accounts.bank_cash.view' where source.permission_key='accounts.reconciliation.view' on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id) select distinct rp.role_id,target.id from identity.role_permissions rp join identity.permissions source on source.id=rp.permission_id join identity.permissions target on target.permission_key='accounts.invoices.view' where source.permission_key='accounts.fee_concessions.view' on conflict do nothing;
create or replace function finance.create_group_fee_invoices(p_school_id uuid,p_student_ids uuid[],p_description text,p_amount numeric,p_discount numeric,p_due_date date)
returns integer language plpgsql security definer set search_path='' as $$
declare v_student uuid;v_number text;v_invoice uuid;v_count integer:=0;v_seq integer;v_month text:=to_char(current_date,'YYYYMM');
begin
 if auth.uid() is null or not (private.has_school_permission(p_school_id,'accounts.manage.manage') or private.has_school_permission(p_school_id,'accounts.group_invoices.create')) then raise exception 'Group invoice create permission required' using errcode='42501';end if;
 if coalesce(array_length(p_student_ids,1),0)<1 or array_length(p_student_ids,1)>500 or nullif(btrim(coalesce(p_description,'')),'') is null or coalesce(p_amount,0)<=0 or coalesce(p_discount,0)<0 or p_discount>=p_amount then raise exception 'Choose 1–500 students, a description and valid amount/discount' using errcode='22023';end if;
 if (select count(distinct x) from unnest(p_student_ids) x)<>(select count(*) from unnest(p_student_ids)) then raise exception 'Duplicate students are not allowed' using errcode='23505';end if;
 if exists(select 1 from unnest(p_student_ids) x where not exists(select 1 from people.students s where s.school_id=p_school_id and s.id=x)) then raise exception 'One or more students do not belong to this school' using errcode='23503';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||'group-invoice-'||v_month,0));
 select count(*)+1 into v_seq from finance.fee_invoices where school_id=p_school_id and invoice_number like 'GRP-'||v_month||'-%';
 foreach v_student in array p_student_ids loop
  v_number:='GRP-'||v_month||'-'||lpad(v_seq::text,6,'0');
  insert into finance.fee_invoices(school_id,student_id,invoice_number,invoice_date,due_date,subtotal,discount,total_amount,status) values(p_school_id,v_student,v_number,current_date,p_due_date,p_amount,p_discount,p_amount-p_discount,'unpaid') returning id into v_invoice;
  insert into finance.invoice_items(school_id,invoice_id,description,amount) values(p_school_id,v_invoice,btrim(p_description),p_amount);
  v_seq:=v_seq+1;v_count:=v_count+1;
 end loop;return v_count;
end $$;
revoke all on function finance.create_group_fee_invoices(uuid,uuid[],text,numeric,numeric,date) from public,anon;
grant execute on function finance.create_group_fee_invoices(uuid,uuid[],text,numeric,numeric,date) to authenticated;
create or replace function finance.post_operational_source() returns trigger language plpgsql security definer set search_path='' as $$
declare v_date date;v_amount numeric;v_description text;v_type text;v_debit_code text;v_credit_code text;v_debit_id uuid;v_credit_id uuid;v_entry_id uuid;
begin
 if auth.uid() is null then raise exception 'Authenticated actor required for accounting integration' using errcode='42501';end if;
 if tg_table_name='fee_invoices' then v_date:=coalesce(new.invoice_date,current_date);v_amount:=new.total_amount;v_description:='Student fee invoice '||new.invoice_number;v_type:='invoice';v_debit_code:='1100';v_credit_code:='4000';
 elsif tg_table_name='payments' then if coalesce(new.status,'completed')<>'completed' then return new;end if;v_date:=coalesce(new.payment_date::date,current_date);v_amount:=new.amount;v_description:='Student fee payment';v_type:='payment';v_debit_code:=case when lower(coalesce(new.payment_method,'')) in('cash','cash_in_hand') then '1000' else '1010' end;v_credit_code:='1100';
 elsif tg_table_name='expenses' then v_date:=coalesce(new.expense_date,current_date);v_amount:=new.amount;v_description:=new.description;v_type:='expense';v_debit_code:='5900';v_credit_code:='1000';else return new;end if;
 if coalesce(v_amount,0)<=0 then return new;end if;
 if exists(select 1 from finance.journal_entries where school_id=new.school_id and source_type=v_type and source_id=new.id) then return new;end if;
 select id into v_debit_id from finance.chart_of_accounts where school_id=new.school_id and code=v_debit_code and is_active;
 select id into v_credit_id from finance.chart_of_accounts where school_id=new.school_id and code=v_credit_code and is_active;
 if v_debit_id is null or v_credit_id is null then raise exception 'Default accounting accounts are missing' using errcode='23503';end if;
 v_entry_id:=finance.create_journal_entry(new.school_id,v_date,case when v_type='payment' then 'receipt' else 'journal' end,null,v_description,jsonb_build_array(jsonb_build_object('account_id',v_debit_id,'description',v_description,'debit',v_amount,'credit',0),jsonb_build_object('account_id',v_credit_id,'description',v_description,'debit',0,'credit',v_amount)));
 update finance.journal_entries set source_type=v_type,source_id=new.id where school_id=new.school_id and id=v_entry_id;
 perform finance.post_journal_entry(new.school_id,v_entry_id);return new;
end $$;
revoke all on function finance.post_operational_source() from public,anon,authenticated;