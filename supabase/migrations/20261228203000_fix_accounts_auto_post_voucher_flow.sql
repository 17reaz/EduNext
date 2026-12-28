-- Operational transaction triggers must use the draft -> posted voucher workflow.
create or replace function finance.post_operational_source() returns trigger language plpgsql security definer set search_path='' as $$
declare v_date date;v_amount numeric;v_description text;v_type text;v_debit_code text;v_credit_code text;v_debit_id uuid;v_credit_id uuid;v_entry_id uuid;
begin
 if auth.uid() is null then raise exception 'Authenticated actor required for accounting integration' using errcode='42501';end if;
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
 select id into v_debit_id from finance.chart_of_accounts where school_id=new.school_id and code=v_debit_code and is_active;
 select id into v_credit_id from finance.chart_of_accounts where school_id=new.school_id and code=v_credit_code and is_active;
 if v_debit_id is null or v_credit_id is null then raise exception 'Default accounting accounts are missing' using errcode='23503';end if;
 v_entry_id:=finance.create_journal_entry(new.school_id,v_date,case when v_type='payment' then 'receipt' else 'journal' end,null,v_description,
  jsonb_build_array(jsonb_build_object('account_id',v_debit_id,'description',v_description,'debit',v_amount,'credit',0),jsonb_build_object('account_id',v_credit_id,'description',v_description,'debit',0,'credit',v_amount)));
 update finance.journal_entries set source_type=v_type,source_id=new.id where school_id=new.school_id and id=v_entry_id;
 perform finance.post_journal_entry(new.school_id,v_entry_id);
 return new;
end $$;
revoke all on function finance.post_operational_source() from public,anon,authenticated;