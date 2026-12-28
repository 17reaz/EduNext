insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id
from identity.role_permissions source
join identity.permissions src on src.id=source.permission_id and src.permission_key='accounts.overview.view'
join identity.permissions target on target.permission_key in('accounts.chart_of_accounts.view','accounts.vouchers.view','accounts.bank_cash.view','accounts.settings.view')
on conflict do nothing;