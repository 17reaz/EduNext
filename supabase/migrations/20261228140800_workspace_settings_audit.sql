-- Include school-scoped workspace settings changes in the immutable audit stream.
create or replace function private.capture_module_workspace_setting_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Authenticated actor required';
  end if;

  insert into operations.module_workspace_events (
    school_id, module_key, page_key, record_id, operation,
    actor_id, old_data, new_data
  ) values (
    new.school_id,
    new.module_key,
    'settings',
    gen_random_uuid(),
    tg_op,
    auth.uid(),
    case when tg_op = 'UPDATE' then jsonb_build_object('settings', old.settings) else null end,
    jsonb_build_object('settings', new.settings)
  );

  return new;
end;
$function$;

revoke all on function private.capture_module_workspace_setting_event() from public, anon, authenticated;

drop trigger if exists module_workspace_settings_audit on operations.module_workspace_settings;
create trigger module_workspace_settings_audit
  after insert or update on operations.module_workspace_settings
  for each row execute function private.capture_module_workspace_setting_event();
