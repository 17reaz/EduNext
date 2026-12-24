# HR module

The HR workspace is school-scoped and uses the shared `people.staff` directory for employee identity. HR-specific data is stored in the `public.hr_*` tables. The database migration is `20261224083120_hr_module_foundation`.

## Workflows
- Employee profiles and employment status
- Daily employee attendance
- Leave types and leave applications with approval
- Payroll periods and salary entries
- Work schedules and schedule overrides
- Employee profile update requests
- HR reports, data checks, and settings

All HR tables have row-level security enabled. Do not bypass school scoping in client queries; policies use the active school membership and HR permission keys.

The application build and lint are validated through the repository CI workflow before merge.

The dashboard entry point is routed through `DashboardPage` and the active school context.
