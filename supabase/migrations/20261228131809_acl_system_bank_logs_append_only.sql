-- Keep the ACL bank log workflow append-only; reconciliation remains in Accounts.
drop policy if exists acl_bank_logs_update on finance.bank_statement_lines;
drop policy if exists acl_bank_logs_delete on finance.bank_statement_lines;
