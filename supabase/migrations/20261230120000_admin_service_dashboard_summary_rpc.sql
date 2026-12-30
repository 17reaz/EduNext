-- Restore the Admin Service dashboard RPC and keep collection labels in sync
-- with the fields consumed by the Admin Service UI.
create or replace function public.get_admin_service_dashboard_summary(p_school_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_result jsonb := '{}'::jsonb;
  v_total bigint := 0;
  v_awaiting bigint := 0;
  v_collected numeric(14,2) := 0;
  v_outstanding numeric(14,2) := 0;
  v_can_view_requests boolean := private.has_school_table_permission(
    p_school_id, 'admin_service', 'requests', 'view'
  );
  v_can_view_collections boolean := private.has_school_permission(
    p_school_id, 'admin-service.collections.view'
  );
begin
  if auth.uid() is null
    or p_school_id is null
    or (not v_can_view_requests and not v_can_view_collections) then
    raise exception 'You do not have permission to view Admin Service summaries'
      using errcode = '42501';
  end if;

  if v_can_view_requests then
    select count(*),
      count(*) filter (where r.status in ('open', 'waiting'))
    into v_total, v_awaiting
    from admin_service.requests r
    where r.school_id = p_school_id;

    v_result := v_result || jsonb_build_object(
      'total_requests', v_total,
      'awaiting_action', v_awaiting
    );
  else
    v_result := v_result || jsonb_build_object(
      'total_requests', null,
      'awaiting_action', null
    );
  end if;

  if v_can_view_collections then
    select coalesce(sum(c.amount), 0)
    into v_collected
    from admin_service.collections c
    where c.school_id = p_school_id
      and c.status = 'collected';

    select coalesce(sum(greatest(r.fee_amount - coalesce(paid.total, 0), 0)), 0)
    into v_outstanding
    from admin_service.requests r
    left join lateral (
      select sum(c.amount) as total
      from admin_service.collections c
      where c.school_id = r.school_id
        and c.request_id = r.id
        and c.status = 'collected'
    ) paid on true
    where r.school_id = p_school_id
      and r.status not in ('rejected', 'cancelled');

    v_result := v_result || jsonb_build_object(
      'collected_total', v_collected,
      'outstanding_total', v_outstanding
    );
  else
    v_result := v_result || jsonb_build_object(
      'collected_total', null,
      'outstanding_total', null
    );
  end if;

  return v_result;
end
$function$;

create or replace function public.get_admin_service_collection_request_labels(p_school_id uuid)
returns table (
  id uuid,
  request_no text,
  title text,
  requester_name text,
  fee_amount numeric,
  status text,
  collected_amount numeric,
  outstanding_amount numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null
    or p_school_id is null
    or not private.has_school_permission(
      p_school_id, 'admin-service.collections.view'
    ) then
    raise exception 'You do not have permission to view Admin Service collections'
      using errcode = '42501';
  end if;

  return query
  select
    r.id,
    r.request_no,
    r.title,
    r.requester_name,
    r.fee_amount,
    r.status,
    coalesce(sum(c.amount) filter (where c.status = 'collected'), 0)::numeric,
    greatest(
      r.fee_amount - coalesce(sum(c.amount) filter (where c.status = 'collected'), 0),
      0
    )::numeric
  from admin_service.requests r
  left join admin_service.collections c
    on c.school_id = r.school_id
    and c.request_id = r.id
  where r.school_id = p_school_id
  group by r.id, r.request_no, r.title, r.requester_name, r.fee_amount, r.status
  order by r.request_no;
end
$function$;

revoke all on function public.get_admin_service_dashboard_summary(uuid) from public, anon;
grant execute on function public.get_admin_service_dashboard_summary(uuid) to authenticated;
revoke all on function public.get_admin_service_collection_request_labels(uuid) from public, anon;
grant execute on function public.get_admin_service_collection_request_labels(uuid) to authenticated;

notify pgrst, 'reload schema';
