# Admin Service Module

- Status: In progress
- Created: 2026-12-28
- Target branch: main
- Related repository: 17reaz/EduNext

## Outcome
Turn the existing Admin Service navigation entries into operational school-scoped workflows for service requests, fee collections and service configuration.

## Scope
- Service requests: create, search, filter, track status, due dates, priority and request activity.
- Collections: record partial/full payments, generate receipts, record payment method/reference, void/refund with reason.
- Settings: manage the service catalogue, fees, turnaround time, approval requirement, availability and school-level request/collection rules.
- Preserve existing dashboard shell and existing admin_service.requests data.
- Keep all records scoped by school_id and enforce authorization through existing RLS permission helper.
- Do not enable or redesign dynamic RBAC.

## Acceptance criteria
- [ ] Service requests create with generated school-specific request number.
- [ ] Request status and assignment changes are recorded in an immutable activity log.
- [ ] Collection receipts are generated and collections cannot exceed outstanding service fees.
- [ ] Void/refund actions require a reason and are recorded in request activity.
- [ ] Service catalogue and module settings persist per school.
- [ ] RLS policies use the existing admin-service permission checks and tenant boundaries.
- [ ] All three navigation pages render the dedicated Admin Service workspace.
- [ ] Typecheck, lint, build and CI are verified.
- [ ] Production database migration is applied only after explicit production-migration approval.

## Database impact
- Extend admin_service.requests additively; retain all existing rows and columns.
- Add service_catalogue, collections, request_events and school_settings.
- Add indexes, constraints, generated request/receipt numbers, audit triggers and RLS.
- Migration: 20261228140000_admin_service_workflows.sql.
- Existing request table permissions remain the authorization source; related tables reuse private.has_school_table_permission.

## API and UI impact
- Add AdminServicePage and route existing module registry entries through ModulePageView.
- Use the existing Supabase client and school permission hook.
- No new provider, Edge Function or environment variable.

## Verification and delivery
- Source changes are delivered via PR to main.
- CI checks are required before merge.
- Migration application and Vercel deployment are reported separately.


## Final workflow extension (28 Dec 2026)
- Approval routing: assign an active school staff approver, approve/reject through an atomic RPC, require a rejection reason, and retain approval history.
- Staff assignment: assign requests to active staff within the same school; database triggers reject cross-school or inactive staff.
- Receipts and reporting: print-ready receipt view and CSV exports for filtered requests and collections.
- SLA: due-soon/overdue alerts with acknowledgement; the migration enables pg_cron and schedules hourly generation, with workspace-open generation as a fallback.
- Security: approval fields can only transition through the approval RPC; request creation cannot self-mark a request approved; approval history is append-only and SLA acknowledgement is column-restricted.
- Validation: CI runs typecheck, lint and production build; SQL guardrail tests cover RLS, RPC privileges, trigger protections and relational integrity.
- Remaining acceptance: verify the complete workflow with a real school user/staff set and confirm the project's pg_cron job status after the production migration.


## Production verification (28 Dec 2026)
- All six Admin Service workflow migrations are recorded in the production Supabase migration history.
- `pg_cron` 1.6.4 is installed and the active `admin-service-sla-alerts` job is scheduled hourly.
- RLS is enabled on approval history and SLA alerts; approval decisions and staff lookup RPCs are permission checked.
- Direct approval-history insertion, direct SLA-alert insertion, and mutation of SLA recipients are denied to authenticated users.
- Supabase advisor review found the duplicate request policies and missing Admin Service foreign-key indexes; the follow-up migration removed the duplicates and added the indexes. Remaining SECURITY DEFINER notices relate to the intentionally authenticated, permission-checked RPCs; unused-index notices are expected before production traffic exercises the new paths.
- End-to-end UI acceptance with a real school staff account and verification of the first scheduled SLA run remain outstanding.
