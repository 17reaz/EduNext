-- Issue #287: derive staff attribution from permission, with an explicit requester mode.
alter table public.support_ticket_messages
  add column if not exists acting_as_requester boolean not null default false;

create or replace function private.support_message_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_is_requester boolean;
  v_can_manage boolean;
begin
  new.author_id := auth.uid();
  new.created_at := now();
  select exists (
    select 1 from public.support_tickets t
    where t.school_id = new.school_id and t.id = new.ticket_id and t.requester_id = auth.uid()
  ) into v_is_requester;
  v_can_manage := private.can_manage_support(new.school_id);

  if new.acting_as_requester and (not v_can_manage or not v_is_requester) then
    raise exception 'Only a support manager who opened this ticket can reply as requester' using errcode = '42501';
  end if;

  new.is_staff := v_can_manage and not new.acting_as_requester;
  return new;
end
$function$;

revoke all on function private.support_message_before_insert() from public, anon, authenticated;
