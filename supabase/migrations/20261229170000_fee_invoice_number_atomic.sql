-- Issue #34: allocate fee invoice numbers atomically per school and day.
-- The unique index is the final integrity guard; the advisory lock serializes
-- number allocation for concurrent requests from the same school/day.
create unique index if not exists fee_invoices_school_invoice_number_uidx
  on finance.fee_invoices (school_id, invoice_number);

drop function if exists finance.create_fee_invoice_with_item(uuid, uuid, text, text, numeric, numeric, date);

create function finance.create_fee_invoice_with_item(
  p_school_id uuid,
  p_student_id uuid,
  p_description text,
  p_subtotal numeric,
  p_discount numeric,
  p_due_date date default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_invoice_id uuid;
  v_invoice_number text;
  v_prefix text := 'EN-' || to_char(current_date, 'YYYYMMDD') || '-';
  v_sequence bigint;
  v_total numeric;
begin
  if auth.uid() is null
    or not private.has_school_table_permission(p_school_id, 'finance', 'fee_invoices', 'create')
    or not private.has_school_table_permission(p_school_id, 'finance', 'invoice_items', 'create') then
    raise exception 'Not authorized to create fee invoices' using errcode = '42501';
  end if;

  if p_subtotal is null or p_discount is null
    or p_subtotal < 0 or p_discount < 0 or p_discount > p_subtotal then
    raise exception 'Discount must be non-negative and cannot exceed subtotal' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_description, '')), '') is null
    or char_length(btrim(p_description)) > 500 then
    raise exception 'Invoice description must contain 1 to 500 characters' using errcode = '22023';
  end if;
  if not exists (
    select 1 from people.students
    where school_id = p_school_id and id = p_student_id
  ) then
    raise exception 'Student not found in this school' using errcode = '23503';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_school_id::text || ':' || v_prefix, 0)
  );

  select coalesce(max(substring(invoice_number from char_length(v_prefix) + 1)::bigint), 0) + 1
    into v_sequence
  from finance.fee_invoices
  where school_id = p_school_id
    and invoice_number like v_prefix || '%'
    and substring(invoice_number from char_length(v_prefix) + 1) ~ '^[0-9]+$';

  v_invoice_number := v_prefix || lpad(v_sequence::text, 6, '0');
  v_total := p_subtotal - p_discount;

  insert into finance.fee_invoices(
    school_id, student_id, invoice_number, invoice_date, due_date,
    subtotal, discount, total_amount, status
  ) values (
    p_school_id, p_student_id, v_invoice_number, current_date, p_due_date,
    p_subtotal, p_discount, v_total, case when v_total = 0 then 'paid' else 'unpaid' end
  ) returning id into v_invoice_id;

  insert into finance.invoice_items(school_id, invoice_id, description, amount)
  values (p_school_id, v_invoice_id, btrim(p_description), p_subtotal);

  return v_invoice_id;
end
$function$;

revoke all on function finance.create_fee_invoice_with_item(uuid, uuid, text, numeric, numeric, date) from public, anon;
grant execute on function finance.create_fee_invoice_with_item(uuid, uuid, text, numeric, numeric, date) to authenticated;
