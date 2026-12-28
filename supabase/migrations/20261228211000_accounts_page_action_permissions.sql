insert into identity.permissions(permission_key,description) values
('accounts.settings.create','Create fiscal years and accounting settings'),
('accounts.chart_of_accounts.update','Update custom chart of accounts entries'),
('accounts.reconciliation.create','Add bank statement transactions')
on conflict(permission_key) do update set description=excluded.description;
insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id from identity.role_permissions source
join identity.permissions src on src.id=source.permission_id and src.permission_key='accounts.manage.manage'
join identity.permissions target on target.permission_key in('accounts.settings.create','accounts.chart_of_accounts.update','accounts.reconciliation.create') on conflict do nothing;
insert into identity.role_permissions(role_id,permission_id)
select distinct source.role_id,target.id from identity.role_permissions source
join identity.permissions src on src.id=source.permission_id and src.permission_key='accounts.bank_cash.create'
join identity.permissions target on target.permission_key='accounts.reconciliation.create' on conflict do nothing;