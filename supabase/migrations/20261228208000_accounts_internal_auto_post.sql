-- Keep operational auto-posting inside a private database trigger path; no client-side voucher permission bypass.
create or replace function finance.post_operational_source() returns trigger language plpgsql security definer set search_path='' as $$
declare v_date date;v_amount numeric;v_description text;v_type text;v_debit_code text;v_credit_code text;v_debit_id uuid;v_credit_id uuid;v_entry_id uuid;v_fiscal_id uuid;v_number text;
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
 select id into v_fiscal_id from finance.fiscal_years where school_id=new.school_id and status='open' and v_date between starts_on and ends_on order by starts_on desc limit 1;
 if v_fiscal_id is null then raise exception 'No open fiscal year covers transaction date %',v_date using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(new.school_id::text||to_char(v_date,'YYYYMM'),0));
 select 'JV-'||to_char(v_date,'YYYYMM')||'-'||lpad((count(*)+1)::text,6,'0') into v_number from finance.journal_entries where school_id=new.school_id and to_char(entry_date,'YYYYMM')=to_char(v_date,'YYYYMM');
 insert into finance.journal_entries(school_id,fiscal_year_id,entry_number,entry_date,voucher_type,description,status,total_debit,total_credit,created_by)
 values(new.school_id,v_fiscal_id,v_number,v_date,case when v_type='payment' then 'receipt' else 'journal' end,v_description,'draft',v_amount,v_amount,auth.uid()) returning id into v_entry_id;
 insert into finance.journal_lines(school_id,journal_entry_id,account_id,line_description,debit,credit) values(new.school_id,v_entry_id,v_debit_id,v_description,v_amount,0),(new.school_id,v_entry_id,v_credit_id,v_description,0,v_amount);
 update finance.journal_entries set source_type=v_type,source_id=new.id where school_id=new.school_id and id=v_entry_id;
 update finance.journal_entries set status='posted',posted_by=auth.uid(),posted_at=now() where school_id=new.school_id and id=v_entry_id;
 return new;
end $$;
revoke all on function finance.post_operational_source() from public,anon,authenticated;