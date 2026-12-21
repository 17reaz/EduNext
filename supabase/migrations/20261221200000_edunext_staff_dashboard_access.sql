-- All school roles can open the dashboard overview.
-- The dashboard RPC still enforces this permission before returning school statistics.
insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key = 'dashboard.view'
where r.name = 'Staff'
on conflict do nothing;
