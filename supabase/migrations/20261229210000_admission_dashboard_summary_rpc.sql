-- Issue #133: provide complete admission dashboard totals independently of paginated rows.
create or replace function admission.get_admission_dashboard_summary(p_school_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_result jsonb;
  v_total bigint;
  v_under_review bigint;
  v_accepted bigint;
  v_paid_total numeric(14,2);
  v_paid_count bigint;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'admission.applicants.view') then
    raise exception 'You do not have permission to view admission applicants' using errcode = '42501';
  end if;

  select count(*) into v_total from admission.applicants where school_id = p_school_id;
  select count(*) into v_under_review from admission.applicants where school_id = p_school_id and status = 'under_review';
  select count(*) into v_accepted from admission.applicants where school_id = p_school_id and status = 'accepted';

  if private.has_school_permission(p_school_id, 'admission.collections.view') then
    select coalesce(sum(amount),0), count(*) into v_paid_total, v_paid_count
    from admission.collections where school_id = p_school_id and payment_status = 'paid';
  end if;

  v_result := jsonb_build_object(
    'total_applicants', v_total,
    'under_review', v_under_review,
    'accepted', v_accepted,
    'fees_collected', v_paid_total,
    'paid_receipts', v_paid_count
  );
  return v_result;
end
$function$;

revoke all on function admission.get_admission_dashboard_summary(uuid) from public, anon;
grant execute on function admission.get_admission_dashboard_summary(uuid) to authenticated;
