-- Issue #43: validate signup full_name before Auth metadata is persisted.
create or replace function private.validate_auth_full_name_metadata()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_full_name text;
begin
  if new.raw_user_meta_data ? 'full_name' then
    v_full_name := btrim(coalesce(new.raw_user_meta_data->>'full_name', ''));
    if v_full_name = '' or char_length(v_full_name) > 120 then
      raise exception 'Full name must contain 1 to 120 characters' using errcode = '22023';
    end if;
    new.raw_user_meta_data := jsonb_set(new.raw_user_meta_data, '{full_name}', to_jsonb(v_full_name), true);
  end if;
  return new;
end
$function$;

drop trigger if exists validate_auth_full_name_metadata on auth.users;
create trigger validate_auth_full_name_metadata
before insert or update of raw_user_meta_data on auth.users
for each row
execute function private.validate_auth_full_name_metadata();

revoke all on function private.validate_auth_full_name_metadata() from public, anon, authenticated;
