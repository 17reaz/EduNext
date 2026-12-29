-- Issue #76: validate the active Free Trial plan before creating a trial subscription.
create or replace function private.bootstrap_school_trial_subscription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_plan platform.subscription_plans%rowtype;
  v_plan_count integer;
  v_trial_days integer;
  v_limit_key text;
  v_limit_value numeric;
begin
  select count(*) into v_plan_count
  from platform.subscription_plans
  where lower(name) = 'free trial' and is_active = true;

  if v_plan_count <> 1 then
    raise exception 'Exactly one active Free Trial plan must be configured before onboarding a school'
      using errcode = '23514';
  end if;

  select * into v_plan
  from platform.subscription_plans
  where lower(name) = 'free trial' and is_active = true
  for share;

  if v_plan.price is distinct from 0::numeric then
    raise exception 'The active Free Trial plan must have a zero price' using errcode = '23514';
  end if;
  if v_plan.features is null
    or jsonb_typeof(v_plan.features) <> 'object'
    or jsonb_typeof(v_plan.features->'limits') <> 'object'
    or jsonb_typeof(v_plan.features->'modules') <> 'array' then
    raise exception 'The active Free Trial plan has an invalid feature configuration' using errcode = '23514';
  end if;

  if jsonb_typeof(v_plan.features->'trial_days') <> 'number' then
    raise exception 'The active Free Trial plan must define trial_days' using errcode = '23514';
  end if;
  v_trial_days := (v_plan.features->>'trial_days')::numeric;
  if v_trial_days < 1 or v_trial_days > 365
    or trunc((v_plan.features->>'trial_days')::numeric) <> (v_plan.features->>'trial_days')::numeric then
    raise exception 'Free Trial duration must be an integer from 1 to 365 days' using errcode = '23514';
  end if;

  foreach v_limit_key in array array['students', 'staff', 'storage_mb'] loop
    if jsonb_typeof(v_plan.features->'limits'->v_limit_key) <> 'number' then
      raise exception 'Free Trial plan limit % is missing or invalid', v_limit_key using errcode = '23514';
    end if;
    v_limit_value := (v_plan.features->'limits'->>v_limit_key)::numeric;
    if v_limit_value < 0 or v_limit_value > 1000000000 or trunc(v_limit_value) <> v_limit_value then
      raise exception 'Free Trial plan limit % must be a bounded non-negative integer', v_limit_key using errcode = '23514';
    end if;
  end loop;

  if jsonb_array_length(v_plan.features->'modules') = 0 then
    raise exception 'Free Trial plan must enable at least one module' using errcode = '23514';
  end if;

  insert into platform.subscriptions(school_id, plan_id, status, started_at, expires_at)
  values (new.id, v_plan.id, 'trial', now(), now() + make_interval(days => v_trial_days))
  on conflict do nothing;

  return new;
end
$function$;

revoke all on function private.bootstrap_school_trial_subscription() from public, anon, authenticated;
