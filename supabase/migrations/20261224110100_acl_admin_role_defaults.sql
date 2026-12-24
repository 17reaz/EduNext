-- Ensure newly created schools receive the same role administration defaults.
create or replace function private.seed_admin_acl_permissions()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.name='Admin' and new.school_id is not null then
  insert into identity.role_permissions(role_id,permission_id)
  select new.id,p.id from identity.permissions p where p.permission_key in ('roles.view','roles.manage')
  on conflict do nothing;
 end if;
 return new;
end; $$;
revoke all on function private.seed_admin_acl_permissions() from public,anon,authenticated;
drop trigger if exists seed_admin_acl_permissions on identity.roles;
create trigger seed_admin_acl_permissions after insert on identity.roles
for each row execute function private.seed_admin_acl_permissions();