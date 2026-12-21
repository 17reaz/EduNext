# Feature-first application structure

EduNex is organized by business domain. Each feature owns its API/service layer, types, hooks, components and pages as the domain grows.

## Current boundaries

- `auth/` — authentication and session workflows.
- `schools/` — school workspace and membership APIs.
- `staff/` — employee records and staff invitations.
- `students/` — student lifecycle (foundation).
- `academics/` — sessions, classes, sections and subjects (foundation).
- `attendance/` — daily attendance workflows (foundation).
- `finance/` — fee structures, invoices and payments (foundation).
- `assessment/` — exams, marks and reports (foundation).
- `settings/` — school configuration (foundation).

## Rules

1. Pages should call feature API functions instead of embedding database queries.
2. Keep domain types inside the owning feature unless shared by multiple domains.
3. Put reusable cross-feature UI in `src/components`.
4. Put authentication/authorization primitives in `src/lib/rbac` and `src/hooks`.
5. Every school-scoped database operation must validate tenant membership and permission in Supabase. UI permission checks are for experience only, never the security boundary.
6. Do not import implementation details from another feature. Expose a small API from that feature instead.
