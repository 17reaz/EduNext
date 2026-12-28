# Remaining Workspace Pages — Operational Configuration

- **Status:** Configured baseline; dedicated domain workflows still pending on prototype pages
- **Owner:** EduNex maintainers
- **Updated:** 2026-12-28
- **Related PR:** #325
- **Target branch:** `main`
- **Working branch:** `feat/configure-remaining-workspace-pages`

## 1. Audit correction

The initial 33-page inventory counted several destinations that are already routed through dedicated feature pages. The dashboard's actual route precedence was checked before implementation.

- **22 destinations remain in this generic-workspace slice:** 19 prototype pages and 3 real-table CRUD pages.
- Library catalogue, circulation, patrons, overdue, reports and settings use the dedicated `LibraryPage`.
- Inventory, Accounts and Alumni destinations use their dedicated module pages and are not part of this remaining-workspace scope.

## 2. In-scope destinations

### Prototype workspace — 19 pages

- ACL & System (8): Audit Trail, Institutions, Print template catalog, Payment gateways, Attendance connections, Critical alerts, Feature announcements, Bank logs.
- Transport (4): Fuel, Maintenance, Reports, Settings.
- Communications (3): Templates, Newsletters, Settings.
- Material Distribution (2): Reports, Settings.
- Resources (2): Documents, Settings.

These pages now have school-scoped forms, persistence, search, edit/delete where appropriate, report summaries/CSV export, settings persistence and required-field/type/business-rule validation. They remain clearly labelled as prototypes because they do not yet replace their generic workspace store with dedicated domain tables and complete domain lifecycle rules.

### Real-table CRUD — 3 pages

- Transport: Routes & Stops (`transport.routes`).
- Transport: Fleet Vehicles (`transport.vehicles`).
- Material Distribution: Stock Distribution Ledger (`inventory.stock_movements`).

These use typed forms and school-scoped related-record selectors. Stock movements are append-only; corrections must be made with compensating movements.

## 3. Security and data behavior

- Prototype records/settings are school-scoped and protected by Supabase RLS and the existing dynamic permission catalogue.
- Transport route/vehicle and inventory stock movement tables retain their existing table-level permission policies.
- Gateway pages store non-secret configuration metadata only; credentials and bank secrets are not accepted.
- Audit events are append-only. Record create/update/delete and settings insert/update operations are captured by private trigger functions.
- The Audit Trail page reads the school-wide workspace event stream using the dedicated `acl-system.audit_trail.view` permission.
- Settings saves merge edited values with the previously saved settings object instead of overwriting untouched keys.
- CSV exports include record data or audit action context and avoid displaying internal UUID identifiers as labels.

## 4. Acceptance criteria

- [x] AC-1: All 22 in-scope destinations resolve to configured forms, reports, settings or typed table CRUD.
- [x] AC-2: Prototype records/settings use school-scoped Supabase persistence.
- [x] AC-3: RLS and existing page/table permission helpers enforce tenant access.
- [x] AC-4: Workspace record and settings changes are captured in the immutable audit stream.
- [x] AC-5: Reports are read-only and derive summaries from persisted workspace records.
- [x] AC-6: Forms validate required fields, numeric/date/email values and selected cross-field business rules.
- [x] AC-7: Existing dedicated Library, Inventory, Accounts and Alumni pages remain on their dedicated feature routes.
- [x] AC-8: GitHub CI passed TypeScript build, Vitest and ESLint on commit `b03d5d5`; a final rerun covers the subsequent export/audit migration commits.
- [ ] AC-9: Browser acceptance across school roles and real tenant data.
- [ ] AC-10: Verify production Vercel deployment after merge.

## 5. Database changes

- Existing workspace tables: `operations.module_workspace_records`, `operations.module_workspace_settings`, `operations.module_workspace_events`.
- Existing record/settings RLS policies and dynamic page permission entries were verified in the connected Supabase project.
- `20261228140700_workspace_audit_visibility.sql`: audit stream select policy uses the dedicated school audit permission.
- `20261228140800_workspace_settings_audit.sql`: captures settings insert/update events in the audit stream.
- Both migrations above were applied to Supabase project `yabxfipentvmsrdjqbfg`.
- No existing business tables or records were destructively changed.

## 6. Remaining work

1. Replace the 19 prototype pages' generic workspace records with dedicated domain tables and full domain workflows, module by module.
2. Add purpose-built workflow transitions and domain-specific reporting for Transport and Material Distribution.
3. Complete browser acceptance for view/create/update/delete and audit visibility using separate school roles.
4. Verify the Vercel production deployment after the final merge.
