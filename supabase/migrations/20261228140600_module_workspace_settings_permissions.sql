-- Add explicit write capability for each module's school settings workspace.
with modules(module_key) as (
  values ('acl-system'),('inventory'),('library'),('transport'),('accounts'),
         ('communications'),('material-distribution'),('resources')
)
insert into identity.permissions(permission_key, description)
select module_key || '.settings.update', 'Update ' || replace(module_key, '-', ' ') || ' settings'
from modules
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key in (
  'acl-system.settings.update','inventory.settings.update','library.settings.update',
  'transport.settings.update','accounts.settings.update','communications.settings.update',
  'material-distribution.settings.update','resources.settings.update'
)
where r.name = 'Admin'
on conflict do nothing;

revoke all on function operations.touch_module_workspace_updated_at() from public, anon, authenticated;
