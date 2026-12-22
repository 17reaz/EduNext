create table if not exists platform.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
alter table platform.platform_admins enable row level security;
revoke all on platform.platform_admins from anon, authenticated;

alter table platform.subscription_plans
  add column if not exists description text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
alter table platform.subscriptions
  add column if not exists grace_period_ends_at timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists cancelled_at timestamptz;
alter table platform.billing_transactions
  add column if not exists plan_id uuid references platform.subscription_plans(id),
  add column if not exists billing_months smallint,
  add column if not exists payment_method text,
  add column if not exists payment_reference text,
  add column if not exists payment_note text,
  add column if not exists reviewed_by uuid references auth.users(id),
  add column if not exists reviewed_at timestamptz,
  add column if not exists paid_at timestamptz;
alter table platform.billing_transactions
  add constraint billing_transactions_billing_months_check
  check (billing_months is null or billing_months in (1,3,6,12));

create or replace function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from platform.platform_admins pa where pa.user_id = (select auth.uid()));
$$;
revoke all on function private.is_platform_admin() from public, anon;
grant execute on function private.is_platform_admin() to authenticated;

create or replace function public.is_edunext_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.is_platform_admin(); $$;
revoke all on function public.is_edunext_platform_admin() from public, anon;
grant execute on function public.is_edunext_platform_admin() to authenticated;

grant usage on schema platform to authenticated;
drop policy if exists platform_admin_select_schools on core.schools;
create policy platform_admin_select_schools on core.schools for select to authenticated
using (private.is_platform_admin());

drop policy if exists active_plans_read on platform.subscription_plans;
create policy active_plans_read on platform.subscription_plans for select to authenticated
using (coalesce(is_active, false) or private.is_platform_admin());
drop policy if exists platform_admin_manage_plans on platform.subscription_plans;
create policy platform_admin_manage_plans on platform.subscription_plans for all to authenticated
using (private.is_platform_admin()) with check (private.is_platform_admin());
drop policy if exists platform_admin_read_subscriptions on platform.subscriptions;
create policy platform_admin_read_subscriptions on platform.subscriptions for select to authenticated
using (private.is_platform_admin());
drop policy if exists platform_admin_read_transactions on platform.billing_transactions;
create policy platform_admin_read_transactions on platform.billing_transactions for select to authenticated
using (private.is_platform_admin());

insert into platform.subscription_plans(name, price, billing_cycle, features, is_active, description)
values ('Free Trial', 0, 'monthly',
  '{"limits":{"students":0,"staff":0,"storage_mb":0},"modules":["*"],"trial_days":30}'::jsonb,
  true, 'Configurable 30-day trial. A limit value of 0 means unlimited.')
on conflict (name) do nothing;

insert into platform.subscriptions(school_id, plan_id, status, started_at, expires_at)
select s.id, p.id, 'trial', now(), null
from core.schools s cross join platform.subscription_plans p
where p.name = 'Free Trial'
  and not exists (select 1 from platform.subscriptions x where x.school_id = s.id);

create or replace function private.bootstrap_school_trial_subscription()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_plan_id uuid;
begin
  select id into v_plan_id from platform.subscription_plans
  where name = 'Free Trial' and is_active = true limit 1;
  if v_plan_id is not null then
    insert into platform.subscriptions(school_id, plan_id, status, started_at, expires_at)
    values (new.id, v_plan_id, 'trial', now(), now() + interval '30 days')
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists on_school_create_trial_subscription on core.schools;
create trigger on_school_create_trial_subscription after insert on core.schools
for each row execute function private.bootstrap_school_trial_subscription();

create or replace function platform.get_school_entitlements(p_school_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_result jsonb;
begin
  if not private.is_school_member(p_school_id) then raise exception 'School membership required'; end if;
  select jsonb_build_object(
    'subscription_id', s.id,
    'status', case
      when s.expires_at is not null and s.expires_at <= now()
        and (s.grace_period_ends_at is null or s.grace_period_ends_at <= now()) then 'expired'
      when s.expires_at is not null and s.expires_at <= now() then 'grace'
      else s.status end,
    'started_at', s.started_at, 'expires_at', s.expires_at,
    'grace_period_ends_at', s.grace_period_ends_at,
    'plan', jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price,
      'billing_cycle', p.billing_cycle, 'description', p.description, 'features', p.features)
  ) into v_result
  from platform.subscriptions s join platform.subscription_plans p on p.id = s.plan_id
  where s.school_id = p_school_id order by s.started_at desc nulls last limit 1;
  return v_result;
end;
$$;
revoke all on function platform.get_school_entitlements(uuid) from public, anon;
grant execute on function platform.get_school_entitlements(uuid) to authenticated;

create or replace function private.can_create_school_resource(p_school_id uuid, p_resource text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare v_features jsonb; v_limit integer; v_used bigint;
begin
  select p.features into v_features from platform.subscriptions s
  join platform.subscription_plans p on p.id = s.plan_id
  where s.school_id = p_school_id and s.status in ('trial','active','past_due')
    and (s.expires_at is null or s.expires_at > now() or s.grace_period_ends_at > now())
  order by s.started_at desc nulls last limit 1;
  if v_features is null then return false; end if;
  v_limit := coalesce((v_features -> 'limits' ->> p_resource)::integer, 0);
  if v_limit <= 0 then return true; end if;
  if p_resource = 'students' then
    select count(*) into v_used from people.students where school_id = p_school_id;
  elsif p_resource = 'staff' then
    select count(*) into v_used from people.staff where school_id = p_school_id;
  else return false;
  end if;
  return v_used < v_limit;
end;
$$;
revoke all on function private.can_create_school_resource(uuid,text) from public, anon;
grant execute on function private.can_create_school_resource(uuid,text) to authenticated;
drop policy if exists student_subscription_limit on people.students;
create policy student_subscription_limit on people.students as restrictive for insert to authenticated
with check (private.can_create_school_resource(school_id, 'students'));
drop policy if exists staff_subscription_limit on people.staff;
create policy staff_subscription_limit on people.staff as restrictive for insert to authenticated
with check (private.can_create_school_resource(school_id, 'staff'));

create or replace function platform.request_renewal(
  p_school_id uuid, p_plan_id uuid, p_billing_months smallint, p_payment_method text,
  p_payment_reference text default null, p_payment_note text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_plan platform.subscription_plans%rowtype; v_subscription_id uuid; v_transaction_id uuid;
begin
  if not private.is_school_member(p_school_id) then raise exception 'Active school membership required'; end if;
  if p_billing_months not in (1,3,6,12) then raise exception 'Billing duration must be 1, 3, 6 or 12 months'; end if;
  if p_payment_method not in ('bank_transfer','mobile_banking','cash','card','other') then raise exception 'Unsupported payment method'; end if;
  select * into v_plan from platform.subscription_plans where id = p_plan_id and is_active = true;
  if not found then raise exception 'Selected plan is unavailable'; end if;
  select id into v_subscription_id from platform.subscriptions where school_id = p_school_id
  order by started_at desc nulls last limit 1;
  insert into platform.billing_transactions(school_id,subscription_id,plan_id,billing_months,amount,status,payment_method,payment_reference,payment_note)
  values (p_school_id,v_subscription_id,p_plan_id,p_billing_months,v_plan.price * p_billing_months,'pending',
    p_payment_method,nullif(trim(coalesce(p_payment_reference,'')),''),nullif(trim(coalesce(p_payment_note,'')),'')) returning id into v_transaction_id;
  return v_transaction_id;
end;
$$;
revoke all on function platform.request_renewal(uuid,uuid,smallint,text,text,text) from public, anon;
grant execute on function platform.request_renewal(uuid,uuid,smallint,text,text,text) to authenticated;

create or replace function platform.approve_billing_transaction(p_transaction_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_tx platform.billing_transactions%rowtype; v_current platform.subscriptions%rowtype;
  v_new_subscription_id uuid; v_starts_at timestamptz; v_expires_at timestamptz;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
  select * into v_tx from platform.billing_transactions where id = p_transaction_id for update;
  if not found then raise exception 'Billing request not found'; end if;
  if v_tx.status <> 'pending' then raise exception 'Only pending requests can be approved'; end if;
  if v_tx.plan_id is null or v_tx.billing_months is null then raise exception 'Billing request is missing plan details'; end if;
  select * into v_current from platform.subscriptions where school_id = v_tx.school_id
  order by started_at desc nulls last limit 1 for update;
  v_starts_at := case when v_current.expires_at > now() then v_current.expires_at else now() end;
  v_expires_at := v_starts_at + make_interval(months => v_tx.billing_months::integer);
  if v_current.id is not null then
    update platform.subscriptions set status = 'superseded', updated_at = now() where id = v_current.id;
  end if;
  insert into platform.subscriptions(school_id,plan_id,status,started_at,expires_at,grace_period_ends_at)
  values (v_tx.school_id,v_tx.plan_id,'active',v_starts_at,v_expires_at,v_expires_at + interval '7 days')
  returning id into v_new_subscription_id;
  update platform.billing_transactions set status='paid',subscription_id=v_new_subscription_id,
    reviewed_by=auth.uid(),reviewed_at=now(),paid_at=now() where id=v_tx.id;
  insert into platform.audit_logs(school_id,actor_id,action,entity_type,entity_id,metadata)
  values (v_tx.school_id,auth.uid(),'billing.approved','billing_transaction',v_tx.id,
    jsonb_build_object('subscription_id',v_new_subscription_id,'amount',v_tx.amount,'plan_id',v_tx.plan_id));
  return v_new_subscription_id;
end;
$$;
revoke all on function platform.approve_billing_transaction(uuid) from public, anon;
grant execute on function platform.approve_billing_transaction(uuid) to authenticated;

create or replace function platform.reject_billing_transaction(p_transaction_id uuid,p_reason text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_tx platform.billing_transactions%rowtype;
begin
  if not private.is_platform_admin() then raise exception 'Platform administrator access required'; end if;
  select * into v_tx from platform.billing_transactions where id=p_transaction_id for update;
  if not found then raise exception 'Billing request not found'; end if;
  if v_tx.status <> 'pending' then raise exception 'Only pending requests can be rejected'; end if;
  update platform.billing_transactions set status='rejected',
    payment_note=coalesce(nullif(trim(coalesce(p_reason,'')),''),payment_note),
    reviewed_by=auth.uid(),reviewed_at=now() where id=v_tx.id;
  insert into platform.audit_logs(school_id,actor_id,action,entity_type,entity_id,metadata)
  values (v_tx.school_id,auth.uid(),'billing.rejected','billing_transaction',v_tx.id,jsonb_build_object('reason',p_reason));
end;
$$;
revoke all on function platform.reject_billing_transaction(uuid,text) from public, anon;
grant execute on function platform.reject_billing_transaction(uuid,text) to authenticated;
