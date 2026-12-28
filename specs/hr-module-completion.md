# HR Module Completion

- **Status:** In progress (95% estimated)
- **Target branch:** `main`
- **Audit date:** 28 Dec 2026
- **School scope:** Every operational record is scoped by `school_id`.

## Delivered

- Employee profile workspace linked to `people.staff`, including confirmation/contract dates, emergency contacts, address and bank details.
- Employee attendance register with same-day employee/date upsert and check-in/check-out validation.
- Leave applications and leave-type settings.
- Annual leave balances initialized from the configured leave quota for active employees.
- Approval consumes available balance and writes a leave ledger transaction.
- Idempotent year-end carry-forward with an HR-configurable cap.
- Audited approval/rejection for leave, profile-update and schedule-override requests.
- Payroll periods and employee salary entries; net salary is calculated by a database trigger.
- Payroll lifecycle: draft approval, salary-value guard after approval, period lock and payment posting through a permission-checked RPC.
- Payslip print view with browser Print / Save as PDF.
- Private employee document vault: PDF/JPG/PNG uploads up to 10 MB, metadata register and short-lived signed downloads.
- Actionable HR data checks for missing profiles, expiring contracts/documents, missing attendance check-outs, draft payroll and pending leave.
- Work schedules, employee schedule overrides, overview metrics, searchable lists and CSV exports.

## Database security and integrity

- RLS enabled and verified on twelve HR tables:
  - `hr_employee_profiles`
  - `hr_employee_attendance`
  - `hr_leave_applications`
  - `hr_leave_types`
  - `hr_payroll_entries`
  - `hr_payroll_periods`
  - `hr_profile_update_requests`
  - `hr_schedule_overrides`
  - `hr_work_schedules`
  - `hr_leave_balances`
  - `hr_leave_transactions`
  - `hr_employee_documents`
- Permission-checked RPCs: `review_hr_request`, `initialize_hr_leave_balances`, `rollover_hr_leave_balances`, `hr_payroll_action`.
- Payroll trigger calculates net salary and prevents salary edits after approval; payment updates are allowed only through the payroll RPC.
- Database constraints cover leave date ranges, payroll period dates, attendance checkout and schedule times.
- All migrations in this phase were applied to Supabase project `yabxfipentvmsrdjqbfg`.

## Remaining before completion

- Employee document delete/replace lifecycle and expiry reminders.
- Onboarding/exit checklist automation and automated reminders.
- School-calendar-aware working-day leave calculations (current leave request duration is calendar-day based).
- Configurable attendance thresholds, overtime and school-holiday-aware attendance/leave rules.
- Expanded data checks, payroll reconciliation and end-to-end role-based browser acceptance tests.

## Verification

- [x] Supabase migrations applied.
- [x] New RPC signatures and payroll triggers verified.
- [x] RLS enabled on all twelve HR tables.
- [x] Private `hr-employee-documents` bucket and three storage-object policies verified.
- [ ] GitHub CI TypeScript, unit tests and lint confirmation for latest UI changes.
- [ ] Browser acceptance and production deployment verification.

## Recent commits

- HR leave/payroll UI: `cc7d22f2c8b41d4a094578f4c4bb80b7b6e5cca7`
- Leave balance and payroll lifecycle: `caff49416738f5cce764ba137f93a9d0ac30dd1f`
- RLS and payroll lock hardening: `3909b92f71c4939d5c50ace536680c1f8c3d9577`
- Leave balance initialization: `e5388a8e7d50887f9f8324d8193e4f52aa501457`
- Payroll workflow guard fix: `d555f3421af46268f42b98c7074d1596871a8b5f`
- Leave carry-forward: `7a95ec9039a2d88f170fee3856061a95ae435f15`
- Development progress: `a1ae196e89e2c32670f6e5d726c072d8e88ac30f`

- Private document vault migration: `2e4c34858b767d8771aa5d631b5e4cac3f891a2d`
- Employee documents navigation and UI: `145fe869c7646190d77bb78d5c2e358c146fe0d4`
- HR progress update: `878308056c744ff7eeb36a2a45b5efd11e1f8714`

- HR actionable data checks and expanded employee profile fields: `3669708338f4cfa7d824326081242b461a0d6821` (latest page revision)
- HR progress update: `c502961d951a9f8edbef39ff15697291171d2619`

- HR actionable checks and employee profile lifecycle fields: `b7825696ba9b2cc3e3d14545cdac2593a5133264`
- Human-readable HR record labels: `352873f3ab0508476e628ed75ec381bd001efb12`
