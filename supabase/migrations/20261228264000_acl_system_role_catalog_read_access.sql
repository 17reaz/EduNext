-- Allow the role viewer to inspect the permission catalogue used by the role matrix.
create or replace function public.get_school_permission_catalog(p_school_id uuid)
returns table(permission_key text,description text,permission_group text)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if not private.has_school_permission(p_school_id,'roles.view')
    and not private.has_school_permission(p_school_id,'roles.manage')
    and not private.has_school_permission(p_school_id,'acl-system.roles.view')
    and not private.has_school_permission(p_school_id,'acl-system.permission_catalog.view') then
   raise exception 'You do not have permission to view the permission catalog';
 end if;
 return query select p.permission_key,p.description,split_part(p.permission_key,'.',1)
 from identity.permissions p order by split_part(p.permission_key,'.',1),p.permission_key;
end;
$$;
revoke all on function public.get_school_permission_catalog(uuid) from public,anon;
grant execute on function public.get_school_permission_catalog(uuid) to authenticated;
