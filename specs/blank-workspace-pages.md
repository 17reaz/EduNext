# Blank Workspace Pages — Operational Completion

- **Status:** In progress
- **Owner:** EduNex maintainers
- **Created:** 2026-12-28
- **Related issue/PR:** TBD
- **Target branch:** `main`
- **Working branch:** `feat/complete-blank-workspace-pages`

## 1. Problem and outcome
- **Current behavior / problem:** 33 child pages across ACL & System, Inventory, Library, Transport, Accounts, Communications, Material Distribution, Alumni and Resources render a generic "data connection pending" blueprint or have no operational data workflow.
- **Desired outcome:** Every listed page has a usable, school-scoped workflow backed by persisted Supabase data, including CRUD where appropriate, reports, and per-school settings.
- **Why needed:** The dashboard navigation should lead to working operational pages rather than placeholders.

## 2. Scope
### In scope
- ACL & System: Audit Trail, Institutions, Print template catalog, Payment gateways, Attendance connections, Critical alerts, Feature announcements, Bank logs.
- Inventory: Purchases, Fixed assets, Depreciation, Reports, Settings.
- Library: Browse books, Patrons, Overdue, Reports, Settings.
- Transport: Fuel, Maintenance, Reports, Settings.
- Accounts: Vouchers, Reports, Settings.
- Communications: Templates, Newsletters, Settings.
- Material Distribution: Reports, Settings.
- Alumni: Applications.
- Resources: Documents, Settings.
- Add a typed shared workspace API and consistent forms, tables, filters, report summaries and settings editor.
- Add tenant-scoped persistence, per-page permission checks and append-only record change events.
- Preserve existing module navigation, page slugs, dashboard shell, existing domain tables and existing RBAC preview mode.

### Out of scope
- Enabling global RBAC navigation enforcement or changing role names/templates.
- Exposing payment gateway secrets or bank credentials to browser clients.
- Replacing existing domain tables or changing existing Admission, Student, Teaching & Self-Care, Admin Service, or other working workflows.
- Creating fabricated/demo records.
- Deploying frontend production release; Vercel deployment is verified separately.

### Constraints and dependencies
- All records are scoped to the authenticated school and protected by RLS.
- Permission keys use the existing dynamic permission catalog; the UI is not an authorization boundary.
- Reports are derived from persisted records; settings are school-specific.
- Sensitive platform-wide data remains inaccessible to ordinary school memberships.

## 3. User flows and behavior
1. A signed-in school user opens one of the listed pages from the existing menu.
2. The page loads records/settings for the active school and page only.
3. Users with the corresponding permission can create, edit and delete operational records; read-only reports and audit screens do not expose mutation controls.
4. Settings save per school and page.
5. Each record mutation writes an immutable audit event.
6. Loading, empty, error, success and permission-denied states are shown.

## 4. Acceptance criteria
- [ ] AC-1: All 33 listed pages resolve to an operational page, report, or settings workspace; none shows "Data connection pending".
- [ ] AC-2: Records and settings persist in Supabase and reload after navigation.
- [ ] AC-3: RLS enforces school isolation and page-specific view/create/update/delete permissions.
- [ ] AC-4: Audit events are append-only and record actor, operation and changed data.
- [ ] AC-5: Reports are read-only and summarize persisted module records.
- [ ] AC-6: Forms validate required fields and prevent client-supplied tenant/identity fields.
- [ ] AC-7: Existing menu routes and working module pages remain unchanged.
- [ ] AC-8: Typecheck, lint, build and focused database verification pass, or failures are recorded.

## 5. Database impact
- **Schemas/tables/views affected:** Add `operations.module_workspace_records`, `operations.module_workspace_settings`, `operations.module_workspace_events`; add a private trigger function for immutable event capture.
- **Columns/constraints/indexes:** School/module/page scope, title/status/summary/JSON record payload, audit actor and timestamps; indexes by tenant/module/page and status.
- **RLS/grants/policies:** Per-page permission checks using `private.has_school_permission`; event log read-only to clients; event writes only through a private trigger function.
- **RPC/functions/triggers:** Private audit trigger and updated-at trigger; no client-callable privileged RPC.
- **Migration required:** Yes — forward-only migration `20261228140500_module_workspace_pages.sql`.
- **Backfill/data compatibility:** No existing data is rewritten; existing business tables remain intact.
- **Tenant isolation and authorization:** `school_id` FK to `core.schools`; RLS checks the permission key derived from module/page; membership is checked by the existing trusted helper.
- **Rollback/recovery:** No destructive changes; rollback by disabling page routing and preserving workspace records. Do not drop the new tables after use.

## 6. API and integration impact
- **Frontend API/service/hooks:** Add a typed workspace API adapter and shared page component.
- **Supabase queries/RPC:** Use the three new operations tables with explicit select lists and tenant/page filters.
- **Edge Functions/external providers:** None; no gateway credentials or bank credentials are handled in the browser.
- **Types/validation:** Strict TypeScript page/field registry and Zod validation.
- **Backward compatibility:** Existing page routes and current feature APIs remain unchanged.

## 7. UI and accessibility impact
- **Routes/components:** Existing `/app?module=...&page=...` routes; shared module workspace page.
- **States:** Loading, empty, error, success and permission denied.
- **Responsive behavior:** Compact desktop tables and mobile stacked record cards.
- **Keyboard/screen-reader behavior:** Labelled fields, semantic tables and accessible action labels.
- **Design-system components reused:** Existing shadcn/ui controls and shared dashboard shell.

## 8. Security and privacy review
- Authentication and authorization: Require authenticated Supabase session; derive actor from `auth.uid()`.
- RLS and tenant boundary: Every row carries `school_id`; every policy checks membership plus page-specific permission.
- Input validation and abuse cases: Zod and database constraints; no client writes to audit events.
- Sensitive data exposure: Do not store credentials or secrets in generic workspace payloads.
- Audit/logging requirements: Immutable record-change events.

## 9. Implementation sequence
1. Add the forward-only database migration and verify RLS policies.
2. Add the typed page/field registry and workspace API adapter.
3. Replace the blank-state renderer for the listed modules with list, form, report and settings workflows.
4. Add tests and verify all 33 routes.

## 10. Verification plan
- [ ] Typecheck: `bun run typecheck`
- [ ] Lint: `bun run lint`
- [ ] Production build: `bun run build`
- [ ] Unit/integration tests: focused registry and validation tests.
- [ ] RLS/tenant-isolation tests: cross-school read/write denial and page permission checks.
- [ ] Manual UX verification: all 33 listed routes.
- [ ] Migration applied to intended Supabase project: pending verification.

## 11. Risks, decisions, and open questions
| Item | Decision / risk | Owner | Status |
|---|---|---|---|
| Platform-wide ACL data | Only school-scoped configuration and school-visible audit data are exposed; global gateway secrets remain out of scope | Maintainers | Decided |
| Existing domain models | Keep existing specialized tables intact; use the workspace store for new workflow records | Maintainers | Decided |
| RBAC rollout | Keep navigation in preview mode; enforce data policies through the existing trusted permission helper | Maintainers | Decided |

## 12. Delivery record
- **Implemented commit:** TBD
- **Files changed:** TBD
- **Migration(s):** `20261228140500_module_workspace_pages.sql`
- **Supabase deployment/application:** Pending
- **CI run:** TBD
- **Acceptance criteria:** Not verified
- **Production deployment:** Not verified
