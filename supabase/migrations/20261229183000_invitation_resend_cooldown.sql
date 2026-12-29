-- Issue #56: make invitation resend attempts idempotent and auditable.
alter table identity.school_invitations
  add column if not exists last_resent_at timestamptz,
  add column if not exists resend_count integer not null default 0,
  add column if not exists last_resend_status text not null default 'never',
  add column if not exists last_resend_error text;

alter table identity.school_invitations
  add constraint school_invitations_resend_count_nonnegative check (resend_count >= 0) not valid,
  add constraint school_invitations_resend_status_allowed check (last_resend_status in ('never','sending','sent','failed')) not valid;

create or replace function public.claim_school_invitation_resend(
  p_school_id uuid,
  p_invitation_id uuid
) returns table(email text, full_name text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_invitation identity.school_invitations%rowtype;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id,'staff.invite') then
    raise exception 'You do not have permission to resend school invitations' using errcode = '42501';
  end if;

  select * into v_invitation
  from identity.school_invitations
  where school_id = p_school_id and id = p_invitation_id and status = 'pending'
  for update;
  if not found then
    raise exception 'Pending invitation not found or expired' using errcode = 'P0002';
  end if;
  if v_invitation.last_resent_at is not null and v_invitation.last_resent_at > now() - interval '60 seconds' then
    raise exception 'Invitation resend cooldown is active' using errcode = 'P0001';
  end if;

  update identity.school_invitations
  set last_resent_at = now(),
      resend_count = resend_count + 1,
      last_resend_status = 'sending',
      last_resend_error = null,
      updated_at = now()
  where school_id = p_school_id and id = p_invitation_id;

  return query select v_invitation.email, v_invitation.full_name;
end
$function$;

create or replace function public.complete_school_invitation_resend(
  p_school_id uuid,
  p_invitation_id uuid,
  p_success boolean,
  p_error text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  update identity.school_invitations
  set last_resend_status = case when p_success then 'sent' else 'failed' end,
      last_resend_error = case when p_success then null else left(coalesce(p_error,'Invitation delivery failed'),500) end,
      updated_at = now()
  where school_id = p_school_id and id = p_invitation_id and status = 'pending';
  if not found then raise exception 'Pending invitation not found' using errcode = 'P0002'; end if;
end
$function$;

revoke all on function public.claim_school_invitation_resend(uuid,uuid) from public, anon;
grant execute on function public.claim_school_invitation_resend(uuid,uuid) to authenticated;
revoke all on function public.complete_school_invitation_resend(uuid,uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.complete_school_invitation_resend(uuid,uuid,boolean,text) to service_role;
