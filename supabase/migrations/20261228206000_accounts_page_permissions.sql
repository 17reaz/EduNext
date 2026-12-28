insert into identity.permissions(permission_key,description) values
('accounts.fee_setup.view','View fee setup and class fee structures'),
('accounts.invoices.view','View student invoices'),
('accounts.chart_of_accounts.view','View chart of accounts'),
('accounts.bank_cash.view','View bank and cash accounts'),
('accounts.reconciliation.view','View bank reconciliation')
on conflict(permission_key) do update set description=excluded.description;