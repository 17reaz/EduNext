-- Consolidate SaaS billing read policies and add billing lookup indexes.
drop policy if exists platform_admin_manage_plans on platform.subscription_plans;
create policy platform_admin_insert_plans on platform.subscription_plans for insert to authenticated with check (private.is_platform_admin());
create policy platform_admin_update_plans on platform.subscription_plans for update to authenticated using (private.is_platform_admin()) with check (private.is_platform_admin());
create policy platform_admin_delete_plans on platform.subscription_plans for delete to authenticated using (private.is_platform_admin());
drop policy if exists tenant_member_select on platform.subscriptions;
drop policy if exists platform_admin_read_subscriptions on platform.subscriptions;
create policy tenant_or_platform_admin_read_subscriptions on platform.subscriptions for select to authenticated using (private.is_school_member(school_id) or private.is_platform_admin());
drop policy if exists tenant_member_select on platform.billing_transactions;
drop policy if exists platform_admin_read_transactions on platform.billing_transactions;
create policy tenant_or_platform_admin_read_transactions on platform.billing_transactions for select to authenticated using (private.is_school_member(school_id) or private.is_platform_admin());
create index if not exists idx_platform_subscriptions_school_started_at on platform.subscriptions(school_id,started_at desc);
create index if not exists idx_platform_subscriptions_plan_id on platform.subscriptions(plan_id);
create index if not exists idx_platform_billing_transactions_school_created_at on platform.billing_transactions(school_id,created_at desc);
create index if not exists idx_platform_billing_transactions_plan_id on platform.billing_transactions(plan_id);
create index if not exists idx_platform_billing_transactions_subscription_id on platform.billing_transactions(subscription_id);
create index if not exists idx_platform_billing_transactions_reviewed_by on platform.billing_transactions(reviewed_by);
create index if not exists idx_platform_admins_created_by on platform.platform_admins(created_by);
create or replace function public.is_edunext_platform_admin() returns boolean language sql stable security invoker set search_path = '' as $$ select private.is_platform_admin(); $$;
revoke all on function public.is_edunext_platform_admin() from public, anon;
grant execute on function public.is_edunext_platform_admin() to authenticated;
create or replace function platform.get_school_entitlements(p_school_id uuid) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare v_result jsonb;
begin
  if not private.is_school_member(p_school_id) then raise exception 'School membership required'; end if;
  select jsonb_build_object('subscription_id',s.id,'status',case when s.expires_at is not null and s.expires_at <= now() and (s.grace_period_ends_at is null or s.grace_period_ends_at <= now()) then 'expired' when s.expires_at is not null and s.expires_at <= now() then 'grace' else s.status end,'started_at',s.started_at,'expires_at',s.expires_at,'grace_period_ends_at',s.grace_period_ends_at,'plan',jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'billing_cycle',p.billing_cycle,'description',p.description,'features',p.features)) into v_result from platform.subscriptions s join platform.subscription_plans p on p.id=s.plan_id where s.school_id=p_school_id order by s.started_at desc nulls last limit 1;
  return v_result;
end; $$;
revoke all on function platform.get_school_entitlements(uuid) from public, anon;
grant execute on function platform.get_school_entitlements(uuid) to authenticated;
