-- Align new inventory permissions with the existing school-scoped inventory access model.
-- View rights follow inventory.items_stock.view; write rights follow inventory.manage.manage.
insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id
from identity.role_permissions source
join identity.permissions source_permission on source_permission.id=source.permission_id
join identity.permissions target on target.permission_key like 'inventory.%'
where (
  (target.permission_key like '%.view' and source_permission.permission_key='inventory.items_stock.view')
  or
  (target.permission_key not like '%.view' and source_permission.permission_key='inventory.manage.manage')
)
and target.permission_key in (
  'inventory.suppliers.view','inventory.suppliers.create','inventory.suppliers.update','inventory.suppliers.delete',
  'inventory.purchases.view','inventory.purchases.create','inventory.purchases.update','inventory.purchases.delete',
  'inventory.purchase_lines.view','inventory.purchase_lines.create','inventory.purchase_lines.update','inventory.purchase_lines.delete',
  'inventory.fixed_assets.view','inventory.fixed_assets.create','inventory.fixed_assets.update','inventory.fixed_assets.delete',
  'inventory.depreciation_entries.view','inventory.depreciation_entries.create','inventory.depreciation_entries.update','inventory.depreciation_entries.delete',
  'inventory.reports.view','inventory.settings.view','inventory.settings.update'
)
on conflict do nothing;
