-- Production security hardening discovered during the 2026-12-28 readiness audit.
-- Preserve public application/alumni portal RPCs; restrict internal trigger and HR mutation RPCs.
alter table library.settings enable row level security;

-- Library circulation must be mutated only through the atomic issue/return/renew RPCs.
drop policy if exists permission_insert on library.loans;
drop policy if exists permission_update on library.loans;
drop policy if exists permission_delete on library.loans;
revoke insert, update, delete on library.loans from anon, authenticated;

-- These are trigger-only SECURITY DEFINER functions; callers must not invoke them through PostgREST.
revoke all on function private.bootstrap_school_trial_subscription() from public, anon, authenticated;
revoke all on function private.support_message_after_insert() from public, anon, authenticated;
revoke all on function private.support_message_before_insert() from public, anon, authenticated;
revoke all on function private.support_ticket_before_write() from public, anon, authenticated;
revoke all on function private.validate_student_enrollment() from public, anon, authenticated;

-- HR state-changing RPCs require an authenticated school member and their in-function permission checks.
revoke all on function public.hr_payroll_action(uuid, uuid, text, text) from public, anon;
grant execute on function public.hr_payroll_action(uuid, uuid, text, text) to authenticated;
revoke all on function public.initialize_hr_leave_balances(uuid, integer) from public, anon;
grant execute on function public.initialize_hr_leave_balances(uuid, integer) to authenticated;
revoke all on function public.review_hr_request(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.review_hr_request(uuid, uuid, text, text, text) to authenticated;
revoke all on function public.rollover_hr_leave_balances(uuid, integer, integer, numeric) from public, anon;
grant execute on function public.rollover_hr_leave_balances(uuid, integer, integer, numeric) to authenticated;
