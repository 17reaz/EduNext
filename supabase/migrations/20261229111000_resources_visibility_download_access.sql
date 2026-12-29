insert into identity.permissions(permission_key,description) values
 ('resources.documents.staff.view','View documents marked staff-only'),
 ('resources.documents.restricted.view','View restricted resource documents')
on conflict(permission_key) do update set description=excluded.description;

create or replace function private.can_view_resource_document(p_school_id uuid,p_visibility text)
returns boolean language plpgsql stable security definer set search_path=''
as $$
begin
 if not private.has_school_table_permission(p_school_id,'resources','documents','view') then return false; end if;
 if coalesce(p_visibility,'school')='school' then return true; end if;
 if p_visibility='staff' then return private.has_school_permission(p_school_id,'resources.documents.staff.view'); end if;
 if p_visibility='restricted' then return private.has_school_permission(p_school_id,'resources.documents.restricted.view'); end if;
 return false;
end;
$$;
revoke all on function private.can_view_resource_document(uuid,text) from public,anon;
grant execute on function private.can_view_resource_document(uuid,text) to authenticated;

create or replace function private.resource_download_enabled(p_school_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select coalesce((select (s.settings->>'allow_downloads')::boolean from operations.module_workspace_settings s
  where s.school_id=p_school_id and s.module_key='resources' and s.page_key='settings' limit 1),true)
$$;
revoke all on function private.resource_download_enabled(uuid) from public,anon;
grant execute on function private.resource_download_enabled(uuid) to authenticated;

drop policy if exists tenant_member_select on resources.documents;
drop policy if exists resources_documents_select on resources.documents;
create policy resources_documents_select on resources.documents for select to authenticated
using(private.can_view_resource_document(school_id,visibility));

drop policy if exists resources_document_versions_select on resources.document_versions;
create policy resources_document_versions_select on resources.document_versions for select to authenticated
using(private.has_school_table_permission(school_id,'resources','documents','view') and exists(
 select 1 from resources.documents d where d.school_id=document_versions.school_id and d.id=document_versions.document_id
 and private.can_view_resource_document(d.school_id,d.visibility)
));

drop policy if exists school_resources_select on storage.objects;
create policy school_resources_select on storage.objects for select to authenticated
using(bucket_id='school-resources'
 and private.resource_download_enabled(((storage.foldername(name))[1])::uuid)
 and (
  exists(select 1 from resources.documents d where d.school_id=(((storage.foldername(name))[1])::uuid)
   and d.storage_path=storage.objects.name and private.can_view_resource_document(d.school_id,d.visibility))
  or exists(select 1 from resources.document_versions v join resources.documents d
   on d.school_id=v.school_id and d.id=v.document_id
   where v.school_id=(((storage.foldername(name))[1])::uuid) and v.storage_path=storage.objects.name
   and private.can_view_resource_document(d.school_id,d.visibility))
 ));
