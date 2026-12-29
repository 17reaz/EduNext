-- Issue #64: validate invitation state before password setup and activation.
create or replace function public.get_my_school_invitation_status()
returns table(status text, expires_at timestamptz, school_name text)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user auth.users%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_user from auth.users where id = auth.uid();
  if not found then raise exception 'Authenticated user not found' using errcode = '28000'; end if;

  return query
  select
    case when i.status = 'pending' and i.expires_at <= now() then 'expired' else i.status end,
    i.expires_at,
    s.name
  from identity.school_invitations i
  join core.schools s on s.id = i.school_id
  where i.invited_user_id = v_user.id and lower(i.email) = lower(v_user.email)
  order by i.created_at desc
  limit 1;
end
$function$;

create or replace function public.accept_my_school_invitation()
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user auth.users%rowtype;
  v_invitation identity.school_invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_user from auth.users where id = auth.uid();
  if not found or v_user.email_confirmed_at is null then
    raise exception 'Confirm your invitation email before accepting the school invitation' using errcode = '42501';
  end if;

  select * into v_invitation
  from identity.school_invitations i
  where i.invited_user_id = v_user.id and lower(i.email) = lower(v_user.email)
  order by i.created_at desc
  limit 1
  for update;

  if not found then return 'not_found'; end if;
  if v_invitation.status = 'accepted' then return 'accepted'; end if;
  if v_invitation.status = 'revoked' then return 'revoked'; end if;
  if v_invitation.status = 'expired' or v_invitation.expires_at <= now() then
    update identity.school_invitations set status = 'expired', updated_at = now()
    where id = v_invitation.id and status = 'pending';
    return 'expired';
  end if;
  if v_invitation.status <> 'pending' then return v_invitation.status; end if;

  update identity.school_memberships
  set status = 'active', joined_at = coalesce(joined_at, now())
  where school_id = v_invitation.school_id and user_id = v_user.id and status = 'pending';
  update people.staff
  set status = 'active'
  where school_id = v_invitation.school_id and user_id = v_user.id and status = 'pending';
  update identity.school_invitations
  set status = 'accepted', accepted_at = coalesce(accepted_at, now()), updated_at = now()
  where id = v_invitation.id and status = 'pending';

  return 'accepted';
end
$function$;

create or replace function private.activate_school_invitations_for_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    update identity.school_invitations
    set status = 'expired', updated_at = now()
    where invited_user_id = new.id and lower(email) = lower(new.email)
      and status = 'pending' and expires_at <= now();

    update identity.school_invitations
    set status = 'accepted', accepted_at = coalesce(accepted_at, now()), updated_at = now()
    where invited_user_id = new.id and lower(email) = lower(new.email)
      and status = 'pending' and expires_at > now();

    update identity.school_memberships sm
    set status = 'active', joined_at = coalesce(sm.joined_at, now())
    where sm.user_id = new.id and sm.status = 'pending'
      and exists (
        select 1 from identity.school_invitations i
        where i.school_id = sm.school_id and i.invited_user_id = new.id and i.status = 'accepted'
      );

    update people.staff st
    set status = 'active'
    where st.user_id = new.id and st.status = 'pending'
      and exists (
        select 1 from identity.school_invitations i
        where i.school_id = st.school_id and i.invited_user_id = new.id and i.status = 'accepted'
      );
  end if;
  return new;
end
$function$;

revoke all on function public.get_my_school_invitation_status() from public, anon;
grant execute on function public.get_my_school_invitation_status() to authenticated;
revoke all on function public.accept_my_school_invitation() from public, anon;
grant execute on function public.accept_my_school_invitation() to authenticated;
revoke all on function private.activate_school_invitations_for_user() from public, anon, authenticated;
