-- Issue #37: serialize and make pending renewal requests idempotent per school/plan.
create index if not exists billing_transactions_pending_renewal_lookup_idx
  on platform.billing_transactions (school_id, plan_id, created_at desc)
  where status = 'pending' and plan_id is not null;

create or replace function platform.request_renewal(
  p_school_id uuid,
  p_plan_id uuid,
  p_billing_months smallint,
  p_payment_method text,
  p_payment_reference text default null,
  p_payment_note text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_plan platform.subscription_plans%rowtype;
  v_subscription_id uuid;
  v_transaction_id uuid;
  v_existing platform.billing_transactions%rowtype;
  v_amount numeric;
  v_reference text := nullif(btrim(coalesce(p_payment_reference, '')), '');
  v_note text := nullif(btrim(coalesce(p_payment_note, '')), '');
begin
  if not private.is_school_member(p_school_id) then
    raise exception 'Active school membership required' using errcode = '42501';
  end if;
  if p_billing_months not in (1, 3, 6, 12) then
    raise exception 'Billing duration must be 1, 3, 6 or 12 months' using errcode = '22023';
  end if;
  if p_payment_method not in ('bank_transfer', 'mobile_banking', 'cash', 'card', 'other') then
    raise exception 'Unsupported payment method' using errcode = '22023';
  end if;

  select * into v_plan
  from platform.subscription_plans
  where id = p_plan_id and is_active = true
  for share;
  if not found then
    raise exception 'Selected plan is unavailable' using errcode = 'P0002';
  end if;
  if v_plan.price <= 0 then
    raise exception 'Free plans do not require a payment renewal request' using errcode = '22023';
  end if;
  if v_plan.billing_cycle = 'quarterly' and p_billing_months not in (3, 6, 12) then
    raise exception 'Quarterly plans require at least 3 months' using errcode = '22023';
  elsif v_plan.billing_cycle = 'yearly' and p_billing_months <> 12 then
    raise exception 'Yearly plans require a 12-month term' using errcode = '22023';
  end if;

  v_amount := case v_plan.billing_cycle
    when 'quarterly' then v_plan.price * (p_billing_months / 3.0)
    when 'yearly' then v_plan.price * (p_billing_months / 12.0)
    else v_plan.price * p_billing_months
  end;

  -- A transaction-scoped lock closes the race between concurrent retries.
  perform pg_advisory_xact_lock(
    hashtextextended(p_school_id::text || ':renewal:' || p_plan_id::text, 0)
  );

  select * into v_existing
  from platform.billing_transactions
  where school_id = p_school_id and plan_id = p_plan_id and status = 'pending'
  order by created_at desc
  limit 1
  for update;

  if found then
    if v_existing.billing_months = p_billing_months
      and v_existing.payment_method = p_payment_method
      and coalesce(v_existing.payment_reference, '') = coalesce(v_reference, '') then
      return v_existing.id;
    end if;
    raise exception 'A pending renewal for this plan already exists. Wait for its review before submitting another request.'
      using errcode = '23505';
  end if;

  select id into v_subscription_id
  from platform.subscriptions
  where school_id = p_school_id
  order by started_at desc nulls last
  limit 1;

  insert into platform.billing_transactions(
    school_id, subscription_id, plan_id, billing_months, amount, status,
    payment_method, payment_reference, payment_note
  ) values (
    p_school_id, v_subscription_id, p_plan_id, p_billing_months, v_amount, 'pending',
    p_payment_method, v_reference, v_note
  ) returning id into v_transaction_id;

  return v_transaction_id;
end
$function$;

revoke all on function platform.request_renewal(uuid, uuid, smallint, text, text, text) from public, anon;
grant execute on function platform.request_renewal(uuid, uuid, smallint, text, text, text) to authenticated;
