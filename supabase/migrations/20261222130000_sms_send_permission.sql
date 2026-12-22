-- Allow school Owners to send SMS through the school's configured gateway.
-- Owner access is resolved by the existing private.has_school_permission helper.
insert into identity.permissions (permission_key, description)
values ('communications.sms.send', 'Send SMS messages from the school workspace')
on conflict (permission_key) do update
set description = excluded.description;

create or replace function public.can_send_school_sms(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_school_permission(p_school_id, 'communications.sms.send');
$$;

revoke all on function public.can_send_school_sms(uuid) from public, anon;
grant execute on function public.can_send_school_sms(uuid) to authenticated;
