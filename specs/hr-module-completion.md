# HR Module Completion

- **Status:** In progress
- **Target branch:** `main`
- **Audit date:** 28 Dec 2026
- **School scope:** Every operational record is scoped by `school_id`.

## Delivered in this implementation

- Employee profile workspace linked to `people.staff`.
- Employee attendance register with date/status/check-in/check-out fields and same-day upsert.
- Leave applications with date-range and duration validation.
- Leave-type settings with annual quota and paid/unpaid configuration.
- Review RPC for pending leave applications, profile-update requests and schedule overrides. The RPC validates authentication, school scope, HR manage permission, request type and pending state, and writes reviewer identity/timestamps.
- Payroll periods and employee salary entries. A database trigger calculates `net_salary` and rejects negative or over-deducted salary components.
- Work schedule creation and schedule override requests.
- HR overview, searchable tables and CSV export.
- Development page progress updated to 76%.

## Database integrity and security

- Existing RLS remains enabled on all nine HR tables:
  - `hr_employee_profiles`
  - `hr_employee_attendance`
  - `hr_leave_applications`
  - `hr_leave_types`
  - `hr_payroll_entries`
  - `hr_payroll_periods`
  - `hr_profile_update_requests`
  - `hr_schedule_overrides`
  - `hr_work_schedules`
- Applied migration `20261228180000_hr_workflow_completion.sql`.
- Added server-side approval RPC `public.review_hr_request`.
- Added payroll net-salary calculation trigger and database checks for leave dates, payroll periods, attendance checkout and schedule times.

## Remaining work before HR can be marked complete

- Leave balance ledger: accrual, used days, carry-forward, opening balance and yearly reset.
- Payroll lifecycle: calculate a full period, approval/lock, payment posting and reversals with audit history.
- Payslip PDF generation and employee document storage with private access.
- Attendance analytics, missing-attendance checks, overtime/late rules and export filters.
- Employee lifecycle actions: onboarding checklist, contract/confirmation reminders, resignation and exit clearance.
- End-to-end tests for HR manager, employee self-service and payroll privacy; browser verification.

## Verification status

- [x] Migration applied to Supabase project `yabxfipentvmsrdjqbfg`.
- [x] RLS enablement and policy presence checked for all nine HR tables.
- [ ] TypeScript, lint, unit tests and production build after this commit.
- [ ] Browser acceptance tests and production deployment verification.

## Commits

- HR workspace changes: `cf27da10bce6fb8b6558c68484a18f6980042ae2`
- HR syntax/schedule form fix: `43cefde73e93ef21c48090ff4235e8b4b7ebc10a`
- HR database integrity migration: `b9c3b085eff0a54bc84cb31b884dac459bb1ec4b`
