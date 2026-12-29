-- Issue #139: make generic module actor attribution server-controlled and immutable.
create or replace function private.protect_actor_attribution()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_actor_column text := tg_argv[0];
  v_actor_value jsonb;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new := pg_catalog.jsonb_populate_record(new, pg_catalog.jsonb_build_object(v_actor_column, auth.uid()));
    end if;
  else
    v_actor_value := pg_catalog.to_jsonb(old) -> v_actor_column;
    new := pg_catalog.jsonb_populate_record(new, pg_catalog.jsonb_build_object(v_actor_column, v_actor_value));
  end if;
  return new;
end
$function$;

drop trigger if exists communications_messages_protect_created_by on communications.messages;
create trigger communications_messages_protect_created_by
before insert or update on communications.messages
for each row execute function private.protect_actor_attribution('created_by');

drop trigger if exists resources_documents_protect_uploaded_by on resources.documents;
create trigger resources_documents_protect_uploaded_by
before insert or update on resources.documents
for each row execute function private.protect_actor_attribution('uploaded_by');

drop trigger if exists admin_service_requests_protect_requested_by on admin_service.requests;
create trigger admin_service_requests_protect_requested_by
before insert or update on admin_service.requests
for each row execute function private.protect_actor_attribution('requested_by');

revoke all on function private.protect_actor_attribution() from public, anon, authenticated;
