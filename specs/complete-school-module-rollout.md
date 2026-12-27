# Complete School Module Rollout

- **Status:** Approved
- **Owner:** EduNex maintainers
- **Created:** 2026-12-27
- **Related issue/PR:** TBD
- **Target branch:** `main`

## 1. Problem and outcome
- **Current behavior / problem:** EduNex has 18 registered school modules and 117 navigation entries, but many screens remain view-only blueprints. Several domains already have database foundations and partial workflows.
- **Desired outcome:** Complete existing modules incrementally by extending current schemas, APIs, pages and workflows. Preserve working behavior and contracts.
- **Why needed:** Schools need operational workflows rather than navigation-only placeholders.

## 2. Scope
### In scope
- Audit all 18 modules and classify existing behavior as implemented, partial, or placeholder.
- Extend existing implementations instead of replacing them.
- Implement module-specific types, validation, APIs/hooks, pages, CRUD and workflow actions.
- Add focused forward-only Supabase migrations only where inspection proves they are required.
- Preserve school/tenant isolation, existing RLS, permission checks and audit behavior.
- Add loading, empty, error, success and responsive states; pagination/search/filter where appropriate.
- Integrate related domains through explicit API contracts.
- Deliver work in small reviewable batches with a PR per batch.

### Out of scope
- Enabling or redesigning the full dynamic RBAC system; permission activation remains separate.
- Replacing the dashboard shell, navigation registry, shadcn/ui system, Supabase client or working module pages.
- Introducing fake/demo data, mock-only actions, new UI libraries or broad caching layers.
- Deploying migrations to production without explicit authorization and preflight checks.

### Constraints and dependencies
- Preserve existing behavior and use feature-first architecture.
- All school-owned data remains scoped to the authenticated school.
- Never trust client-provided school IDs; use existing trusted context, RLS and server-side permission checks.
- Inspect exact schema, policies, RPCs, callers and module implementation before coding each batch.
- Keep navigation preview mode unchanged; do not activate RBAC.

## 3. User flows and behavior
1. A school user opens an existing module from the current dashboard navigation.
2. The module loads real school-scoped records with clear loading, empty and error states.
3. Authorized users create, view, update and where appropriate archive/delete records through validated forms.
4. Workflow actions enforce state transitions server-side and show clear outcomes.
5. Reports and settings use the same persisted data and validated APIs.

## 4. Acceptance criteria
- [ ] AC-1: All 18 modules are audited and each navigation entry mapped to an implemented workflow, report, settings page, or explicitly deferred item.
- [ ] AC-2: Existing working pages and API contracts are extended, not replaced.
- [ ] AC-3: Every delivered CRUD workflow uses verified schema and tenant-scoped RLS/RPC authorization.
- [ ] AC-4: No fake data or inert controls are shipped as functional features.
- [ ] AC-5: Every delivered data page covers loading, empty, error and success states.
- [ ] AC-6: Related modules share stable API/data contracts without circular page dependencies.
- [ ] AC-7: Each batch passes available typecheck, lint and production build checks, or records exact failures/not-run status.
- [ ] AC-8: Database migrations are reviewed and tested before production application; production deployment is reported separately.

## 5. Database impact
- **Schemas/tables/views affected:** TBD per batch; inspect existing migrations and deployed schema first.
- **Columns/constraints/indexes:** TBD per batch.
- **RLS/grants/policies:** Preserve existing controls; add narrowly scoped policies or trusted RPC checks only when required.
- **RPC/functions/triggers:** TBD per workflow; verify signatures before use.
- **Migration required:** Only where existing schema cannot safely support the workflow.
- **Backfill/data compatibility:** Review existing rows and constraints before non-null or uniqueness changes.
- **Tenant isolation and authorization:** RLS and trusted server-side checks; frontend guards are not security boundaries.
- **Rollback/recovery:** Forward-only migrations with explicit recovery notes; never rewrite applied migrations.

## 6. API and integration impact
- **Frontend API/service/hooks:** Extend existing feature APIs first; add typed hooks where justified.
- **Supabase queries/RPC:** Use verified table/view/RPC contracts and explicit select lists.
- **Edge Functions/external providers:** Only where trusted server-side integration is required.
- **Types/validation:** Strict TypeScript and Zod schemas following project conventions.
- **Realtime/storage/email/SMS:** Reuse existing infrastructure; no new provider without need.
- **Backward compatibility:** Keep existing call signatures stable or migrate all callers in the same batch.

## 7. UI and accessibility impact
- **Routes/components:** Connect existing navigation entries to real pages progressively; preserve route registry and dashboard shell.
- **States:** Loading, empty, error, success and permission-denied.
- **Responsive behavior:** Mobile-friendly, compact desktop ERP layouts.
- **Keyboard/screen-reader behavior:** Accessible shadcn/Radix controls and labelled inputs.
- **Design-system components reused:** Existing shared shadcn/ui components, tables, sheets, dialogs, forms, toolbar and feedback patterns.

## 8. Security and privacy review
- Authentication and authorization: Preserve current auth/session and trusted permission helpers.
- RLS and tenant boundary: Verify affected table policies and cross-school isolation.
- Input validation and abuse cases: Validate at client and trusted server/database boundaries; protect state transitions and duplicate submissions.
- Sensitive data exposure: Do not expose private student, staff, payroll or finance fields beyond existing authorization.
- Audit/logging requirements: Reuse existing audit facilities for sensitive actions; identify gaps explicitly.

## 9. Implementation sequence
1. Inventory all modules and existing migrations; identify implemented, partial and placeholder workflows.
2. Batch 1: Admission, Student workflows not already implemented, and Discipline integration.
3. Batch 2: Academic/Exam completion and Teaching & Self-Care workflows.
4. Batch 3: Accounts, HR and Inventory.
5. Batch 4: Library, Transport and Material Distribution.
6. Batch 5: Alumni, Admin Service, Resources and Communications.
7. Batch 6: ACL/System and Help & Support operational pages (without enabling RBAC).
8. Verify cross-module workflows, navigation coverage, tenant isolation and regression checks.

## 10. Verification plan
- [ ] Typecheck: `bun run typecheck`
- [ ] Lint: `bun run lint`
- [ ] Production build: `bun run build`
- [ ] Unit/integration tests: focused tests per batch where available.
- [ ] RLS/tenant-isolation tests: verify affected workflows and cross-school denial.
- [ ] Manual UX verification: verify delivered routes, forms, tables and responsive states.
- [ ] Migration applied to intended Supabase project: Not run; requires separate approval and preflight.

## 11. Risks, decisions, and open questions
| Item | Decision / risk | Owner | Status |
|---|---|---|---|
| Existing module coverage | Audit before coding; don't infer from menu labels | Maintainers | In progress |
| RBAC | Keep preview mode; do not activate permissions globally | Maintainers | Decided |
| Database deployment | No production migration apply in this work batch | Maintainers | Decided |
| Breadth | Deliver in reviewable batches; low-priority pages may need later sequencing | Maintainers | Open |

## 12. Delivery record
- **Implemented commit:** TBD
- **Files changed:** TBD
- **Migration(s):** TBD per batch
- **Supabase deployment/application:** Not run
- **CI run:** TBD
- **Acceptance criteria:** Not verified
- **Production deployment:** Not verified
- **Notes:** Initial implementation starts with a source audit and the first approved batch.

## Plan change log
| Date | Change | Reason |
|---|---|---|
| 2026-12-27 | Approved incremental rollout for all 18 modules | Extend existing module foundations into real workflows |
