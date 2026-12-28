-- EduNex Accounts: double-entry ledger, fiscal years, vouchers and bank reconciliation.
create table if not exists finance.fiscal_years(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,
 name text not null,starts_on date not null,ends_on date not null,status text not null default 'open' check(status in('open','closed')),
 created_at timestamptz not null default now(),created_by uuid references auth.users(id) default auth.uid(),
 unique(school_id,id),unique(school_id,name),check(ends_on>=starts_on)
);
create table if not exists finance.chart_of_accounts(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,
 code text not null,name text not null,account_type text not null check(account_type in('asset','liability','equity','income','expense')),
 normal_balance text not null check(normal_balance in('debit','credit')),parent_id uuid,is_system boolean not null default false,
 is_active boolean not null default true,description text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(school_id,id),unique(school_id,code),foreign key(school_id,parent_id) references finance.chart_of_accounts(school_id,id),check(parent_id is null or parent_id<>id)
);
create unique index if not exists finance_chart_account_name_unique on finance.chart_of_accounts(school_id,lower(btrim(name)));
create table if not exists finance.journal_entries(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,fiscal_year_id uuid not null,
 entry_number text not null,entry_date date not null default current_date,voucher_type text not null default 'journal' check(voucher_type in('journal','receipt','payment','contra')),
 reference text,description text not null,status text not null default 'draft' check(status in('draft','posted','reversed')),
 total_debit numeric(14,2) not null default 0 check(total_debit>=0),total_credit numeric(14,2) not null default 0 check(total_credit>=0),
 created_by uuid references auth.users(id) default auth.uid(),posted_by uuid references auth.users(id),posted_at timestamptz,created_at timestamptz not null default now(),
 unique(school_id,id),unique(school_id,entry_number),foreign key(school_id,fiscal_year_id) references finance.fiscal_years(school_id,id)
);
create index if not exists finance_journal_school_date_idx on finance.journal_entries(school_id,entry_date desc);
create table if not exists finance.journal_lines(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,journal_entry_id uuid not null,
 account_id uuid not null,line_description text,debit numeric(14,2) not null default 0 check(debit>=0),credit numeric(14,2) not null default 0 check(credit>=0),
 created_at timestamptz not null default now(),unique(school_id,id),
 foreign key(school_id,journal_entry_id) references finance.journal_entries(school_id,id) on delete cascade,
 foreign key(school_id,account_id) references finance.chart_of_accounts(school_id,id),
 check((debit>0 and credit=0) or (credit>0 and debit=0))
);
create index if not exists finance_journal_lines_account_idx on finance.journal_lines(school_id,account_id);
create table if not exists finance.bank_accounts(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,account_id uuid not null,
 name text not null,bank_name text,account_number_masked text,branch_name text,opening_balance numeric(14,2) not null default 0,
 is_active boolean not null default true,created_at timestamptz not null default now(),unique(school_id,id),
 foreign key(school_id,account_id) references finance.chart_of_accounts(school_id,id)
);
create unique index if not exists finance_bank_accounts_name_unique on finance.bank_accounts(school_id,lower(btrim(name)));
create table if not exists finance.bank_statement_lines(
 id uuid primary key default gen_random_uuid(),school_id uuid not null references core.schools(id) on delete cascade,bank_account_id uuid not null,
 transaction_date date not null,description text not null,reference text,amount numeric(14,2) not null check(amount<>0),
 matched_journal_line_id uuid,matched_at timestamptz,created_at timestamptz not null default now(),unique(school_id,id),
 foreign key(school_id,bank_account_id) references finance.bank_accounts(school_id,id),
 foreign key(school_id,matched_journal_line_id) references finance.journal_lines(school_id,id)
);
do $$ declare t text; begin foreach t in array array['fiscal_years','chart_of_accounts','journal_entries','journal_lines','bank_accounts','bank_statement_lines'] loop
 execute format('alter table finance.%I enable row level security',t);
 execute format('grant select,insert,update,delete on finance.%I to authenticated',t);
 execute format('create policy finance_%I_select on finance.%I for select to authenticated using(private.has_school_table_permission(school_id,''finance'',''%s'',''view''))',t,t,t);
 execute format('create policy finance_%I_insert on finance.%I for insert to authenticated with check(private.has_school_table_permission(school_id,''finance'',''%s'',''create''))',t,t,t);
 execute format('create policy finance_%I_update on finance.%I for update to authenticated using(private.has_school_table_permission(school_id,''finance'',''%s'',''update'')) with check(private.has_school_table_permission(school_id,''finance'',''%s'',''update''))',t,t,t,t);
 execute format('create policy finance_%I_delete on finance.%I for delete to authenticated using(private.has_school_table_permission(school_id,''finance'',''%s'',''delete''))',t,t,t);
end loop; end $$;
with ts(t) as(values('fiscal_years'),('chart_of_accounts'),('journal_entries'),('journal_lines'),('bank_accounts'),('bank_statement_lines')),acts(a) as(values('view'),('create'),('update'),('delete'))
insert into identity.permissions(permission_key,description) select 'finance.'||t||'.'||a,initcap(a)||' finance '||replace(t,'_',' ') from ts cross join acts on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select distinct rp.role_id,p2.id from identity.role_permissions rp join identity.permissions p1 on p1.id=rp.permission_id and p1.permission_key='accounts.manage.manage'
join identity.permissions p2 on p2.permission_key like 'finance.%' on conflict do nothing;

create or replace function finance.ensure_accounting_setup(p_school_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','chart_of_accounts','create') then raise exception 'Accounting setup permission required' using errcode='42501'; end if;
 insert into finance.chart_of_accounts(school_id,code,name,account_type,normal_balance,is_system,description) values
 (p_school_id,'1000','Cash in Hand','asset','debit',true,'Cash held by the school'),(p_school_id,'1010','Bank Account','asset','debit',true,'School bank balances'),
 (p_school_id,'1100','Accounts Receivable','asset','debit',true,'Student fees receivable'),(p_school_id,'1200','Prepaid Expenses','asset','debit',true,'Prepaid operating costs'),
 (p_school_id,'1500','Property & Equipment','asset','debit',true,'School fixed assets'),(p_school_id,'2000','Accounts Payable','liability','credit',true,'Supplier payables'),
 (p_school_id,'2100','Salary Payable','liability','credit',true,'Unpaid staff salaries'),(p_school_id,'3000','Opening Balance Equity','equity','credit',true,'Opening balances'),
 (p_school_id,'4000','Tuition Fee Income','income','credit',true,'Student tuition income'),(p_school_id,'4100','Admission Fee Income','income','credit',true,'Admission income'),
 (p_school_id,'4200','Other Fee Income','income','credit',true,'Other fee income'),(p_school_id,'5000','Staff Salary Expense','expense','debit',true,'Staff salary expense'),
 (p_school_id,'5100','Utilities Expense','expense','debit',true,'Utilities expense'),(p_school_id,'5200','Supplies & Materials Expense','expense','debit',true,'School supplies'),
 (p_school_id,'5300','Maintenance Expense','expense','debit',true,'Repairs and maintenance'),(p_school_id,'5900','Other Operating Expense','expense','debit',true,'Other operating costs')
 on conflict(school_id,code) do nothing;
 insert into finance.fiscal_years(school_id,name,starts_on,ends_on,status)
 select p_school_id,extract(year from current_date)::text,make_date(extract(year from current_date)::int,1,1),make_date(extract(year from current_date)::int,12,31),'open'
 where not exists(select 1 from finance.fiscal_years where school_id=p_school_id and current_date between starts_on and ends_on);
 select id into v_id from finance.fiscal_years where school_id=p_school_id and status='open' and current_date between starts_on and ends_on order by starts_on desc limit 1;
 return jsonb_build_object('fiscal_year_id',v_id,'account_count',(select count(*) from finance.chart_of_accounts where school_id=p_school_id));
end $$;
revoke all on function finance.ensure_accounting_setup(uuid) from public,anon; grant execute on function finance.ensure_accounting_setup(uuid) to authenticated;

create or replace function finance.create_journal_entry(p_school_id uuid,p_entry_date date,p_voucher_type text,p_reference text,p_description text,p_lines jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare fy finance.fiscal_years%rowtype; eid uuid; eno text; l jsonb; d numeric:=0; c numeric:=0;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','journal_entries','create') or not private.has_school_table_permission(p_school_id,'finance','journal_lines','create') then raise exception 'Voucher creation permission required' using errcode='42501'; end if;
 if p_voucher_type not in('journal','receipt','payment','contra') or nullif(btrim(coalesce(p_description,'')),'') is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)<2 then raise exception 'Voucher type, description and at least two lines are required' using errcode='22023'; end if;
 select * into fy from finance.fiscal_years where school_id=p_school_id and p_entry_date between starts_on and ends_on and status='open' for share;
 if not found then raise exception 'No open fiscal year covers this date' using errcode='23514'; end if;
 for l in select value from jsonb_array_elements(p_lines) loop
  if coalesce((l->>'debit')::numeric,0)<0 or coalesce((l->>'credit')::numeric,0)<0 or ((coalesce((l->>'debit')::numeric,0)>0)=(coalesce((l->>'credit')::numeric,0)>0)) then raise exception 'Each line must contain either debit or credit' using errcode='22023'; end if;
  if not exists(select 1 from finance.chart_of_accounts where school_id=p_school_id and id=(l->>'account_id')::uuid and is_active) then raise exception 'Active account not found in this school' using errcode='23503'; end if;
  d:=d+coalesce((l->>'debit')::numeric,0); c:=c+coalesce((l->>'credit')::numeric,0);
 end loop;
 if d<=0 or round(d,2)<>round(c,2) then raise exception 'Voucher is not balanced' using errcode='23514'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_school_id::text||to_char(p_entry_date,'YYYYMM'),0));
 select 'JV-'||to_char(p_entry_date,'YYYYMM')||'-'||lpad((count(*)+1)::text,6,'0') into eno from finance.journal_entries where school_id=p_school_id and to_char(entry_date,'YYYYMM')=to_char(p_entry_date,'YYYYMM');
 insert into finance.journal_entries(school_id,fiscal_year_id,entry_number,entry_date,voucher_type,reference,description,total_debit,total_credit,created_by)
 values(p_school_id,fy.id,eno,p_entry_date,p_voucher_type,nullif(btrim(coalesce(p_reference,'')),''),btrim(p_description),d,c,auth.uid()) returning id into eid;
 for l in select value from jsonb_array_elements(p_lines) loop
  insert into finance.journal_lines(school_id,journal_entry_id,account_id,line_description,debit,credit)
  values(p_school_id,eid,(l->>'account_id')::uuid,nullif(btrim(coalesce(l->>'description','')),''),coalesce((l->>'debit')::numeric,0),coalesce((l->>'credit')::numeric,0));
 end loop;
 return eid;
end $$;
revoke all on function finance.create_journal_entry(uuid,date,text,text,text,jsonb) from public,anon; grant execute on function finance.create_journal_entry(uuid,date,text,text,text,jsonb) to authenticated;

create or replace function finance.post_journal_entry(p_school_id uuid,p_entry_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare e finance.journal_entries%rowtype; d numeric; c numeric;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','journal_entries','update') then raise exception 'Voucher posting permission required' using errcode='42501'; end if;
 select * into e from finance.journal_entries where school_id=p_school_id and id=p_entry_id for update;
 if not found or e.status<>'draft' then raise exception 'Draft voucher not found' using errcode='P0002'; end if;
 if not exists(select 1 from finance.fiscal_years where school_id=p_school_id and id=e.fiscal_year_id and status='open' and e.entry_date between starts_on and ends_on) then raise exception 'Fiscal year is closed' using errcode='23514'; end if;
 select coalesce(sum(debit),0),coalesce(sum(credit),0) into d,c from finance.journal_lines where school_id=p_school_id and journal_entry_id=p_entry_id;
 if d<=0 or round(d,2)<>round(c,2) then raise exception 'Voucher must balance before posting' using errcode='23514'; end if;
 update finance.journal_entries set status='posted',posted_by=auth.uid(),posted_at=now(),total_debit=d,total_credit=c where school_id=p_school_id and id=p_entry_id;
end $$;
revoke all on function finance.post_journal_entry(uuid,uuid) from public,anon; grant execute on function finance.post_journal_entry(uuid,uuid) to authenticated;

create or replace function finance.close_fiscal_year(p_school_id uuid,p_fiscal_year_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','fiscal_years','update') then raise exception 'Fiscal year permission required' using errcode='42501'; end if;
 if exists(select 1 from finance.journal_entries where school_id=p_school_id and fiscal_year_id=p_fiscal_year_id and status='draft') then raise exception 'Post or remove draft vouchers before closing' using errcode='23514'; end if;
 update finance.fiscal_years set status='closed' where school_id=p_school_id and id=p_fiscal_year_id and status='open';
 if not found then raise exception 'Open fiscal year not found' using errcode='P0002'; end if;
end $$;
revoke all on function finance.close_fiscal_year(uuid,uuid) from public,anon; grant execute on function finance.close_fiscal_year(uuid,uuid) to authenticated;

create or replace function finance.reconcile_statement_line(p_school_id uuid,p_statement_line_id uuid,p_journal_line_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare s finance.bank_statement_lines%rowtype; j finance.journal_lines%rowtype; b finance.bank_accounts%rowtype;
begin
 if auth.uid() is null or not private.has_school_table_permission(p_school_id,'finance','bank_statement_lines','update') then raise exception 'Bank reconciliation permission required' using errcode='42501'; end if;
 select * into s from finance.bank_statement_lines where school_id=p_school_id and id=p_statement_line_id for update;
 if not found or s.matched_at is not null then raise exception 'Unmatched statement line not found' using errcode='23514'; end if;
 select * into b from finance.bank_accounts where school_id=p_school_id and id=s.bank_account_id;
 select * into j from finance.journal_lines where school_id=p_school_id and id=p_journal_line_id;
 if not found or j.account_id<>b.account_id or round(j.debit-j.credit,2)<>round(s.amount,2) then raise exception 'Journal line must match bank ledger and exact signed amount' using errcode='23514'; end if;
 update finance.bank_statement_lines set matched_journal_line_id=p_journal_line_id,matched_at=now() where school_id=p_school_id and id=p_statement_line_id;
end $$;
revoke all on function finance.reconcile_statement_line(uuid,uuid,uuid) from public,anon; grant execute on function finance.reconcile_statement_line(uuid,uuid,uuid) to authenticated;

-- Existing schools receive the standard chart and current fiscal year.
do $$ declare s record; begin for s in select id from core.schools loop
 insert into finance.chart_of_accounts(school_id,code,name,account_type,normal_balance,is_system) values
 (s.id,'1000','Cash in Hand','asset','debit',true),(s.id,'1010','Bank Account','asset','debit',true),(s.id,'1100','Accounts Receivable','asset','debit',true),(s.id,'1200','Prepaid Expenses','asset','debit',true),(s.id,'1500','Property & Equipment','asset','debit',true),(s.id,'2000','Accounts Payable','liability','credit',true),(s.id,'2100','Salary Payable','liability','credit',true),(s.id,'3000','Opening Balance Equity','equity','credit',true),(s.id,'4000','Tuition Fee Income','income','credit',true),(s.id,'4100','Admission Fee Income','income','credit',true),(s.id,'4200','Other Fee Income','income','credit',true),(s.id,'5000','Staff Salary Expense','expense','debit',true),(s.id,'5100','Utilities Expense','expense','debit',true),(s.id,'5200','Supplies & Materials Expense','expense','debit',true),(s.id,'5300','Maintenance Expense','expense','debit',true),(s.id,'5900','Other Operating Expense','expense','debit',true) on conflict(school_id,code) do nothing;
 insert into finance.fiscal_years(school_id,name,starts_on,ends_on,status) select s.id,extract(year from current_date)::text,make_date(extract(year from current_date)::int,1,1),make_date(extract(year from current_date)::int,12,31),'open' where not exists(select 1 from finance.fiscal_years f where f.school_id=s.id and current_date between f.starts_on and f.ends_on);
end loop; end $$;