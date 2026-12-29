-- Forward-only hardening for high-priority open issues #180-183 and #191.
-- HR requests must enter review as pending; only authorized HR managers may mutate attendance/review state.

drop policy if exists hr_attendance_manage on public.hr_employee_attendance;
drop policy if exists hr_attendance_insert on public.hr_employee_attendance;
drop policy if exists hr_attendance_update on public.hr_employee_attendance;
drop policy if exists hr_attendance_delete on public.hr_employee_attendance;
create policy hr_attendance_insert on public.hr_employee_attendance
  for insert to authenticated
  with check (private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_attendance_update on public.hr_employee_attendance
  for update to authenticated
  using (private.has_school_permission(school_id,'hr.manage.manage'))
  with check (private.has_school_permission(school_id,'hr.manage.manage'));
create policy hr_attendance_delete on public.hr_employee_attendance
  for delete to authenticated
  using (private.has_school_permission(school_id,'hr.manage.manage'));

-- A leave application cannot self-approve at creation time.
drop policy if exists hr_leave_applications_insert on public.hr_leave_applications;
create policy hr_leave_applications_insert on public.hr_leave_applications
  for insert to authenticated
  with check (
    status='pending' and reviewed_by is null and reviewed_at is null
    and (
      private.has_school_permission(school_id,'hr.manage.manage')
      or exists (
        select 1 from people.staff s
        where s.school_id=hr_leave_applications.school_id
          and s.id=hr_leave_applications.staff_id
          and s.user_id=(select auth.uid())
      )
    )
  );

-- Staff can submit a request, but cannot choose its review outcome or reviewer.
drop policy if exists hr_profile_requests_insert on public.hr_profile_update_requests;
create policy hr_profile_requests_insert on public.hr_profile_update_requests
  for insert to authenticated
  with check (
    status='pending' and reviewed_by is null and reviewed_at is null
    and exists (
      select 1 from people.staff s
      where s.school_id=hr_profile_update_requests.school_id
        and s.id=hr_profile_update_requests.staff_id
        and s.user_id=(select auth.uid())
    )
  );

-- Schedule overrides must be submitted pending; approval remains an HR-manager update.
drop policy if exists hr_schedule_overrides_insert on public.hr_schedule_overrides;
create policy hr_schedule_overrides_insert on public.hr_schedule_overrides
  for insert to authenticated
  with check (
    status='pending' and approved_by is null and approved_at is null
    and (
      private.has_school_permission(school_id,'hr.manage.manage')
      or exists (
        select 1 from people.staff s
        where s.school_id=hr_schedule_overrides.school_id
          and s.id=hr_schedule_overrides.staff_id
          and s.user_id=(select auth.uid())
      )
    )
  );

-- The Edge Function authenticates the platform administrator with the caller's JWT
-- before invoking this service-role-only RPC. Persist that verified identity explicitly.
create or replace function public.sms_approve_recharge(
  p_request_id uuid,
  p_approve boolean,
  p_review_note text default null,
  p_reviewed_by uuid default null
) returns void
language plpgsql
security definer
set search_path=''
as $$
declare
  v_request public.sms_recharge_requests%rowtype;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then
    raise exception 'service role required';
  end if;
  if p_reviewed_by is null then
    raise exception 'Verified platform administrator identity is required';
  end if;

  select * into v_request
  from public.sms_recharge_requests
  where id=p_request_id
  for update;

  if not found or v_request.status <> 'pending' then
    raise exception 'Recharge request is no longer pending';
  end if;

  update public.sms_recharge_requests
  set status=case when p_approve then 'approved' else 'rejected' end,
      reviewed_by=p_reviewed_by,
      reviewed_at=now(),
      review_note=left(coalesce(p_review_note,''),500)
  where id=p_request_id;

  if p_approve then
    insert into public.sms_wallets(school_id,credit_balance)
    values(v_request.school_id,v_request.requested_credits)
    on conflict(school_id) do update
      set credit_balance=public.sms_wallets.credit_balance+excluded.credit_balance,
          updated_at=now();

    insert into public.sms_credit_ledger(
      school_id,transaction_type,credits,reference_id,note,created_by
    ) values (
      v_request.school_id,'recharge',v_request.requested_credits,v_request.id,
      'Manual recharge approved: '||v_request.payment_method||' / '||v_request.transaction_id,
      p_reviewed_by
    );
  end if;
end;
$$;

revoke all on function public.sms_approve_recharge(uuid,boolean,text,uuid) from public,anon,authenticated;
grant execute on function public.sms_approve_recharge(uuid,boolean,text,uuid) to service_role;
