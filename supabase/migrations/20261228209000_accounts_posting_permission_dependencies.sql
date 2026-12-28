insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id
from identity.role_permissions source
join identity.permissions src on src.id=source.permission_id
join identity.permissions target on target.permission_key in('accounts.vouchers.create','accounts.vouchers.update')
where src.permission_key in('accounts.bank_cash.create','accounts.fee_concessions.update')
on conflict do nothing;