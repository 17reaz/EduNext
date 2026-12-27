-- Route HR approval transitions through a permission-checked server-side function.
-- Direct table UPDATE is revoked so clients cannot submit reviewer identity or status fields.
create or replace function public.review_hr_request(
 p_school_id uuid,
 p_request_id uuid,
 p_request_type text,
 p_status text
)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare
 v_reviewer uuid := auth.uid();
 v_updated integer;
begin
 if v_reviewer is null then
  raise exception 'Authentication required' using errcode='42501';
 end if;

 if p_status is null or p_status not in ('approved','rejected') then
  raise exception 'Invalid HR review status' using errcode='22023';
 end if;

 if not private.has_school_permission(p_school_id,'hr.manage.manage') then
  raise exception 'You do not have permission to review HR requests' using errcode='42501';
 end if;

 if p_request_type = 'hr_leave_applications' then
  update public.hr_leave_applications
  set status=p_status, reviewed_by=v_reviewer, reviewed_at=now()
  where id=p_request_id and school_id=p_school_id and status='pending';
 elsif p_request_type = 'hr_profile_update_requests' then
  update public.hr_profile_update_requests
  set status=p_status, reviewed_by=v_reviewer, reviewed_at=now()
  where id=p_request_id and school_id=p_school_id and status='pending';
 elsif p_request_type = 'hr_schedule_overrides' then
  update public.hr_schedule_overrides
  set status=p_status, approved_by=v_reviewer, approved_at=now()
  where id=p_request_id and school_id=p_school_id and status='pending';
 else
  raise exception 'Unsupported HR request type' using errcode='22023';
 end if;

 get diagnostics v_updated = row_count;
 if v_updated = 0 then
  raise exception 'Pending HR request was not found for this school' using errcode='P0002';
 end if;
end;
$$;

revoke all on function public.review_hr_request(uuid,uuid,text,text) from public, anon;
grant execute on function public.review_hr_request(uuid,uuid,text,text) to authenticated;

-- All review transitions must use the RPC above. Read/insert policies remain unchanged.
revoke update on public.hr_leave_applications,
 public.hr_profile_update_requests,
 public.hr_schedule_overrides
from authenticated;
