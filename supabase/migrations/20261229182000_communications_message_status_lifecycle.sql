-- Issue #48: constrain the legacy internal-message status lifecycle.
alter table communications.messages
  add constraint communications_messages_status_allowed
  check (status in ('draft','queued','sending','sent','failed','cancelled','archived')) not valid;

create or replace function communications.enforce_message_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if not (
    (old.status = 'draft' and new.status in ('queued','sent','cancelled','archived'))
    or (old.status = 'queued' and new.status in ('sending','failed','cancelled'))
    or (old.status = 'sending' and new.status in ('sent','failed'))
    or (old.status = 'failed' and new.status in ('draft','queued','cancelled'))
    or (old.status = 'sent' and new.status = 'archived')
    or (old.status = 'cancelled' and new.status in ('draft','archived'))
  ) then
    raise exception 'Invalid message status transition: % -> %', old.status, new.status
      using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists communications_message_status_transition on communications.messages;
create trigger communications_message_status_transition
before update of status on communications.messages
for each row
execute function communications.enforce_message_status_transition();

revoke all on function communications.enforce_message_status_transition() from public, anon, authenticated;
