-- Issue #40: enforce plan validation in the database, not only in the admin UI.
alter table platform.subscription_plans
  add constraint platform_subscription_plans_price_nonnegative
    check (price >= 0) not valid,
  add constraint platform_subscription_plans_cycle_allowed
    check (billing_cycle in ('monthly', 'quarterly', 'yearly')) not valid,
  add constraint platform_subscription_plans_features_object
    check (jsonb_typeof(features) = 'object') not valid;

create or replace function platform.create_subscription_plan(
  p_name text,
  p_description text,
  p_price numeric,
  p_billing_cycle text,
  p_features jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_modules text[];
  v_limit_key text;
  v_limit_value numeric;
  v_plan_id uuid;
  v_allowed_modules constant text[] := array[
    '*', 'teaching-self-care', 'admission', 'students', 'discipline',
    'academic', 'exam', 'alumni', 'accounts', 'inventory', 'hr', 'library',
    'transport', 'material-distribution', 'admin-service', 'resources',
    'communications', 'acl-system', 'help-support'
  ];
begin
  if auth.uid() is null or not private.is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if v_name = '' or char_length(v_name) > 100 then
    raise exception 'Plan name must contain 1 to 100 characters' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 1000 then
    raise exception 'Plan description must not exceed 1000 characters' using errcode = '22023';
  end if;
  if p_price is null or p_price < 0 or p_price > 1000000000 then
    raise exception 'Plan price must be between 0 and 1000000000' using errcode = '22023';
  end if;
  if p_billing_cycle not in ('monthly', 'quarterly', 'yearly') then
    raise exception 'Unsupported billing cycle' using errcode = '22023';
  end if;
  if p_features is null or jsonb_typeof(p_features) <> 'object'
    or jsonb_typeof(p_features->'limits') <> 'object'
    or jsonb_typeof(p_features->'modules') <> 'array' then
    raise exception 'Plan features must contain a limits object and modules array' using errcode = '22023';
  end if;

  foreach v_limit_key in array array['students', 'staff', 'storage_mb'] loop
    if jsonb_typeof(p_features->'limits'->v_limit_key) <> 'number' then
      raise exception 'Plan limit % must be an integer', v_limit_key using errcode = '22023';
    end if;
    v_limit_value := (p_features->'limits'->>v_limit_key)::numeric;
    if v_limit_value < 0 or v_limit_value > 1000000000 or trunc(v_limit_value) <> v_limit_value then
      raise exception 'Plan limit % must be a non-negative bounded integer', v_limit_key using errcode = '22023';
    end if;
  end loop;

  if p_features ? 'trial_days' then
    if jsonb_typeof(p_features->'trial_days') <> 'number'
      or (p_features->>'trial_days')::numeric < 0
      or (p_features->>'trial_days')::numeric > 365
      or trunc((p_features->>'trial_days')::numeric) <> (p_features->>'trial_days')::numeric then
      raise exception 'Trial days must be an integer from 0 to 365' using errcode = '22023';
    end if;
  end if;

  select array_agg(value) into v_modules
  from jsonb_array_elements_text(p_features->'modules') as module(value);
  if coalesce(cardinality(v_modules), 0) = 0
    or exists(select 1 from unnest(v_modules) m where m is null or m = '' or not (m = any(v_allowed_modules)))
    or cardinality(v_modules) <> (select count(distinct m) from unnest(v_modules) m) then
    raise exception 'Modules must be a non-empty list of unique supported EduNex modules' using errcode = '22023';
  end if;
  if '*' = any(v_modules) and cardinality(v_modules) <> 1 then
    raise exception 'The all-modules option cannot be combined with individual modules' using errcode = '22023';
  end if;

  insert into platform.subscription_plans(name, description, price, billing_cycle, features, is_active)
  values (v_name, v_description, p_price, p_billing_cycle, p_features, true)
  returning id into v_plan_id;
  return v_plan_id;
exception
  when unique_violation then
    raise exception 'A billing plan with this name already exists' using errcode = '23505';
end
$function$;

revoke all on function platform.create_subscription_plan(text, text, numeric, text, jsonb) from public, anon;
grant execute on function platform.create_subscription_plan(text, text, numeric, text, jsonb) to authenticated;
