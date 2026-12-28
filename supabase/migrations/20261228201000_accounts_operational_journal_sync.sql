alter table finance.journal_entries add column if not exists source_type text,add column if not exists source_id uuid;
create unique index if not exists finance_journal_source_unique on finance.journal_entries(school_id,source_type,source_id) where source_type is not null and source_id is not null;

create or replace function finance.post_operational_source() returns trigger language plpgsql security definer set search_path='' as $$
declare v_date date; v_amount numeric; v_description text; v_fy uuid; v_id uuid; v_no text; v_type text; v_debit_code text; v_credit_code text; v_debit_id uuid; v_credit_id uuid;
begin
 if auth.uid() is null then raise exception 'Authenticated actor required for accounting integration' using errcode='42501'; end if;
 perform finance.ensure_accounting_setup(new.school_id);
 if tg_table_name='fee_invoices' then
  v_date:=coalesce(new.invoice_date,current_date);v_amount:=new.total_amount;v_description:='Student fee invoice '||new.invoice_number;v_type:='invoice';v_debit_code:='1100';v_credit_code:='4000';
 elsif tg_table_name='payments' then
  if coalesce(new.status,'completed')<>'completed' then return new;end if;
  v_date:=coalesce(new.payment_date::date,current_date);v_amount:=new.amount;v_description:='Student fee payment';v_type:='payment';v_debit_code:=case when lower(coalesce(new.payment_method,'')) in('cash','cash_in_hand') then '1000' else '1010' end;v_credit_code:='1100';
 elsif tg_table_name='expenses' then
  v_date:=coalesce(new.expense_date,current_date);v_amount:=new.amount;v_description:=new.description;v_type:='expense';v_debit_code:='5900';v_credit_code:='1000';
 else return new;end if;
 if coalesce(v_amount,0)<=0 then return new;end if;
 if exists(select 1 from finance.journal_entries where school_id=new.school_id and source_type=v_type and source_id=new.id) then return new;end if;
 select id into v_fy from finance.fiscal_years where school_id=new.school_id and status='open' and v_date between starts_on and ends_on order by starts_on desc limit 1;
 if v_fy is null then raise exception 'No open fiscal year covers transaction date %',v_date using errcode='23514';end if;
 select id into v_debit_id from finance.chart_of_accounts where school_id=new.school_id and code=v_debit_code and is_active;
 select id into v_credit_id from finance.chart_of_accounts where school_id=new.school_id and code=v_credit_code and is_active;
 if v_debit_id is null or v_credit_id is null then raise exception 'Default accounting accounts are missing' using errcode='23503';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.school_id::text||to_char(v_date,'YYYYMM'),0));
 select 'JV-'||to_char(v_date,'YYYYMM')||'-'||lpad((count(*)+1)::text,6,'0') into v_no from finance.journal_entries where school_id=new.school_id and to_char(entry_date,'YYYYMM')=to_char(v_date,'YYYYMM');
 insert into finance.journal_entries(school_id,fiscal_year_id,entry_number,entry_date,voucher_type,description,status,total_debit,total_credit,created_by,posted_by,posted_at,source_type,source_id)
 values(new.school_id,v_fy.id,v_no,v_date,case when v_type='payment' then 'receipt' else 'journal' end,v_description,'posted',v_amount,v_amount,auth.uid(),auth.uid(),now(),v_type,new.id) returning id into v_id;
 insert into finance.journal_lines(school_id,journal_entry_id,account_id,line_description,debit,credit)
 values(new.school_id,v_id,v_debit_id,v_description,v_amount,0),(new.school_id,v_id,v_credit_id,v_description,0,v_amount);
 return new;
end $$;
revoke all on function finance.post_operational_source() from public,anon,authenticated;
drop trigger if exists finance_auto_post_invoice on finance.fee_invoices;
create trigger finance_auto_post_invoice after insert on finance.fee_invoices for each row execute function finance.post_operational_source();
drop trigger if exists finance_auto_post_payment on finance.payments;
create trigger finance_auto_post_payment after insert on finance.payments for each row execute function finance.post_operational_source();
drop trigger if exists finance_auto_post_expense on finance.expenses;
create trigger finance_auto_post_expense after insert on finance.expenses for each row execute function finance.post_operational_source();

create or replace function finance.guard_journal_lines() returns trigger language plpgsql set search_path='' as $$
declare v_entry_id uuid;v_school_id uuid;v_status text;
begin
 v_entry_id:=case when tg_op='DELETE' then old.journal_entry_id else new.journal_entry_id end;
 v_school_id:=case when tg_op='DELETE' then old.school_id else new.school_id end;
 select status into v_status from finance.journal_entries where school_id=v_school_id and id=v_entry_id;
 if v_status is distinct from 'draft' then raise exception 'Journal lines can only be changed while voucher is draft' using errcode='55000';end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke all on function finance.guard_journal_lines() from public,anon,authenticated;
drop trigger if exists finance_journal_lines_immutable on finance.journal_lines;
create trigger finance_journal_lines_immutable before insert or update or delete on finance.journal_lines for each row execute function finance.guard_journal_lines();

create or replace function finance.guard_journal_header() returns trigger language plpgsql set search_path='' as $$
declare d numeric;c numeric;
begin
 if tg_op='INSERT' then if new.status<>'draft' or new.posted_at is not null or new.posted_by is not null then raise exception 'New vouchers must start as draft' using errcode='23514';end if;new.created_by:=auth.uid();return new;end if;
 if tg_op='DELETE' then if old.status<>'draft' then raise exception 'Posted vouchers cannot be deleted' using errcode='55000';end if;return old;end if;
 if old.status<>'draft' then raise exception 'Posted vouchers are immutable' using errcode='55000';end if;
 if new.status not in('draft','posted') then raise exception 'Invalid voucher transition' using errcode='23514';end if;
 if new.status='posted' then
  select coalesce(sum(debit),0),coalesce(sum(credit),0) into d,c from finance.journal_lines where school_id=old.school_id and journal_entry_id=old.id;
  if d<=0 or round(d,2)<>round(c,2) then raise exception 'Voucher must be balanced before posting' using errcode='23514';end if;
  if not exists(select 1 from finance.fiscal_years f where f.school_id=old.school_id and f.id=old.fiscal_year_id and f.status='open' and old.entry_date between f.starts_on and f.ends_on) then raise exception 'Fiscal year is closed' using errcode='23514';end if;
 end if;return new;
end $$;
revoke all on function finance.guard_journal_header() from public,anon,authenticated;
drop trigger if exists finance_journal_header_immutable on finance.journal_entries;
create trigger finance_journal_header_immutable before insert or update or delete on finance.journal_entries for each row execute function finance.guard_journal_header();
revoke update,delete on finance.journal_entries from authenticated;
revoke update,delete on finance.journal_lines from authenticated;
revoke update,delete on finance.fiscal_years from authenticated;
revoke update,delete on finance.bank_statement_lines from authenticated;

create or replace function finance.prevent_fiscal_year_overlap() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from finance.fiscal_years f where f.school_id=new.school_id and f.id is distinct from new.id and daterange(f.starts_on,f.ends_on,'[]') && daterange(new.starts_on,new.ends_on,'[]')) then raise exception 'Fiscal year dates cannot overlap another fiscal year for this school' using errcode='23P01';end if;
 return new;
end $$;
revoke all on function finance.prevent_fiscal_year_overlap() from public,anon,authenticated;
drop trigger if exists finance_fiscal_year_no_overlap on finance.fiscal_years;
create trigger finance_fiscal_year_no_overlap before insert or update on finance.fiscal_years for each row execute function finance.prevent_fiscal_year_overlap();

create or replace function finance.create_bank_account(p_school_id uuid,p_account_id uuid,p_name text,p_bank_name text,p_account_number text,p_branch_name text,p_opening_balance numeric)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_equity uuid;v_journal uuid;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','bank_accounts','create') then raise exception 'Bank account create permission required' using errcode='42501';end if;
 if nullif(btrim(coalesce(p_name,'')),'') is null or coalesce(p_opening_balance,0)<0 then raise exception 'Valid name and non-negative opening balance required' using errcode='22023';end if;
 if not exists(select 1 from finance.chart_of_accounts where school_id=p_school_id and id=p_account_id and account_type='asset' and is_active) then raise exception 'Select an active asset ledger account' using errcode='23503';end if;
 insert into finance.bank_accounts(school_id,account_id,name,bank_name,account_number_masked,branch_name,opening_balance)
 values(p_school_id,p_account_id,btrim(p_name),nullif(btrim(coalesce(p_bank_name,'')),''),case when nullif(btrim(coalesce(p_account_number,'')),'') is null then null else '••••'||right(btrim(p_account_number),4) end,nullif(btrim(coalesce(p_branch_name,'')),''),coalesce(p_opening_balance,0)) returning id into v_id;
 if coalesce(p_opening_balance,0)>0 then
  select id into v_equity from finance.chart_of_accounts where school_id=p_school_id and code='3000' and is_active;
  if v_equity is null then raise exception 'Opening balance equity account is missing' using errcode='23503';end if;
  v_journal:=finance.create_journal_entry(p_school_id,current_date,'journal','OPENING-BALANCE','Opening balance - '||btrim(p_name),jsonb_build_array(jsonb_build_object('account_id',p_account_id,'description','Bank opening balance','debit',p_opening_balance,'credit',0),jsonb_build_object('account_id',v_equity,'description','Opening balance equity','debit',0,'credit',p_opening_balance)));
  perform finance.post_journal_entry(p_school_id,v_journal);
 end if;return v_id;
end $$;
revoke all on function finance.create_bank_account(uuid,uuid,text,text,text,text,numeric) from public,anon;
grant execute on function finance.create_bank_account(uuid,uuid,text,text,text,text,numeric) to authenticated;

create or replace function finance.reconcile_statement_line(p_school_id uuid,p_statement_line_id uuid,p_journal_line_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare s finance.bank_statement_lines%rowtype;j finance.journal_lines%rowtype;b finance.bank_accounts%rowtype;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','bank_statement_lines','update') then raise exception 'Bank reconciliation permission required' using errcode='42501';end if;
 select * into s from finance.bank_statement_lines where school_id=p_school_id and id=p_statement_line_id for update;
 if not found or s.matched_at is not null then raise exception 'Unmatched statement line not found' using errcode='23514';end if;
 select * into b from finance.bank_accounts where school_id=p_school_id and id=s.bank_account_id;
 select * into j from finance.journal_lines where school_id=p_school_id and id=p_journal_line_id;
 if not found or j.account_id<>b.account_id or round(j.debit-j.credit,2)<>round(s.amount,2) then raise exception 'Journal line must match bank ledger and exact signed amount' using errcode='23514';end if;
 update finance.bank_statement_lines set matched_journal_line_id=p_journal_line_id,matched_at=now() where school_id=p_school_id and id=p_statement_line_id;
end $$;
revoke all on function finance.reconcile_statement_line(uuid,uuid,uuid) from public,anon;
grant execute on function finance.reconcile_statement_line(uuid,uuid,uuid) to authenticated;

create or replace function finance.seed_school_accounting_defaults() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into finance.chart_of_accounts(school_id,code,name,account_type,normal_balance,is_system) values
 (new.id,'1000','Cash in Hand','asset','debit',true),(new.id,'1010','Bank Account','asset','debit',true),(new.id,'1100','Accounts Receivable','asset','debit',true),(new.id,'1200','Prepaid Expenses','asset','debit',true),(new.id,'1500','Property & Equipment','asset','debit',true),(new.id,'2000','Accounts Payable','liability','credit',true),(new.id,'2100','Salary Payable','liability','credit',true),(new.id,'3000','Opening Balance Equity','equity','credit',true),(new.id,'4000','Tuition Fee Income','income','credit',true),(new.id,'4100','Admission Fee Income','income','credit',true),(new.id,'4200','Other Fee Income','income','credit',true),(new.id,'5000','Staff Salary Expense','expense','debit',true),(new.id,'5100','Utilities Expense','expense','debit',true),(new.id,'5200','Supplies & Materials Expense','expense','debit',true),(new.id,'5300','Maintenance Expense','expense','debit',true),(new.id,'5900','Other Operating Expense','expense','debit',true) on conflict(school_id,code) do nothing;
 insert into finance.fiscal_years(school_id,name,starts_on,ends_on,status) select new.id,extract(year from current_date)::text,make_date(extract(year from current_date)::int,1,1),make_date(extract(year from current_date)::int,12,31),'open' where not exists(select 1 from finance.fiscal_years where school_id=new.id and current_date between starts_on and ends_on);
 return new;
end $$;
revoke all on function finance.seed_school_accounting_defaults() from public,anon,authenticated;
drop trigger if exists core_school_seed_accounting on core.schools;
create trigger core_school_seed_accounting after insert on core.schools for each row execute function finance.seed_school_accounting_defaults();