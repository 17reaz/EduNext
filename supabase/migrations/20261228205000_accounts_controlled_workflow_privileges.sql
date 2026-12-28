-- Prevent direct client writes around workflows that must be atomic.
revoke insert,update,delete on finance.bank_accounts from authenticated;
revoke update,delete on finance.fee_concessions from authenticated;