-- Secure school resource upload rules at the database boundary.
create or replace function resources.enforce_document_settings()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
 v_settings jsonb;
 v_max_bytes bigint:=20971520;
 v_allowed jsonb;
 v_retention_days integer:=0;
begin
 select s.settings into v_settings from operations.module_workspace_settings s
 where s.school_id=new.school_id and s.module_key='resources' and s.page_key='settings' limit 1;
 if v_settings is not null then
  v_max_bytes:=least(20971520,greatest(1048576,coalesce((v_settings->>'max_file_size_mb')::integer,20)*1048576));
  v_allowed:=v_settings->'allowed_mime_types';
  v_retention_days:=greatest(0,coalesce((v_settings->>'retention_days')::integer,0));
  if v_settings ? 'default_visibility' and tg_op='INSERT' then new.visibility:=coalesce(v_settings->>'default_visibility',new.visibility); end if;
  if v_settings ? 'default_category' and tg_op='INSERT' and (new.category is null or new.category='') then new.category:=v_settings->>'default_category'; end if;
 end if;
 if new.file_size is not null and new.file_size>v_max_bytes then
  raise exception 'File exceeds the configured school resource upload limit' using errcode='23514';
 end if;
 if new.mime_type is not null and v_allowed is not null and jsonb_typeof(v_allowed)='array'
   and not (v_allowed ? new.mime_type) then
  raise exception 'File type is not allowed by school resource settings' using errcode='23514';
 end if;
 if new.retention_until is null and v_retention_days>0 and tg_op='INSERT' then
  new.retention_until:=(current_date+v_retention_days);
 end if;
 new.updated_at:=now();
 return new;
end;
$$;
drop trigger if exists enforce_document_settings on resources.documents;
create trigger enforce_document_settings before insert or update on resources.documents
for each row execute function resources.enforce_document_settings();
revoke all on function resources.enforce_document_settings() from public,anon,authenticated;
