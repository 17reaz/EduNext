# EduNex — Canonical Development Plan

This file defines the repository's planning contract and is the canonical entry point for the current approved implementation plan.

## Source-of-truth rules

1. **Before implementation:** write the approved plan here for cross-cutting work, or create `specs/<feature>.md` for a self-contained feature.
2. **One canonical plan per change:** do not maintain competing copies of the same scope or acceptance criteria in chat, issues, comments, or other documents. Link supporting issues/PRs instead.
3. **Plan before code:** implementation must not begin until scope, acceptance criteria, and database/API impact are recorded. Small documentation-only or typo fixes may use a concise plan.
4. **Approval:** the user approves the plan before implementation. If implementation discovers a material scope or data-contract change, update the plan and obtain approval before proceeding.
5. **Keep it current:** update status, decisions, migration/API details, and acceptance evidence in the same plan as work progresses.
6. **No assumptions:** mark unknowns as TBD; inspect existing schema, RLS, RPCs, and callers before proposing changes.
7. **Completion:** mark each acceptance criterion pass/fail/not-run and record the commit, migrations, deployment status, and checks. Never claim an unverified deployment or test.

## Where plans live

- `docs/plan.md`: cross-cutting work, platform-wide changes, and the planning standard.
- `specs/<feature>.md`: detailed, independently scoped feature plans. Use a short kebab-case feature name.
- `docs/AI_CONTEXT.md`: stable architecture, product boundaries, and mandatory engineering/security rules; not a substitute for a feature plan.
- `docs/MODULE_ARCHITECTURE.md`: stable module structure; not a feature backlog.
- GitHub Issues: tracking and discussion; link to the canonical plan rather than duplicating it.

## Approved active plans

Approved active plan: [Complete School Module Rollout](../specs/complete-school-module-rollout.md). Work is delivered in reviewable batches; do not enable RBAC or deploy production migrations without separate approval.

## Feature plan template

Copy this template to `specs/<feature>.md` and complete it before coding.

---

# <Feature name>

- **Status:** Draft | Awaiting approval | Approved | In progress | Blocked | Complete
- **Owner:** TBD
- **Created:** YYYY-MM-DD
- **Related issue/PR:** TBD
- **Target branch:** `main`

## 1. Problem and outcome

- **Current behavior / problem:**
- **Desired outcome:**
- **Why this change is needed:**

## 2. Scope

### In scope
-

### Out of scope
-

### Constraints and dependencies
- Preserve existing behavior:
- Tenant/security constraints:
- Related modules or workflows:

## 3. User flows and behavior

1.
2.
3.

Include loading, empty, error, success, permission-denied, and responsive states where relevant.

## 4. Acceptance criteria

Write observable, testable criteria. Each criterion must be independently verifiable.

- [ ] AC-1:
- [ ] AC-2:
- [ ] AC-3:

## 5. Database impact

- **Schemas/tables/views affected:** None | list exact objects
- **Columns/constraints/indexes:** None | details
- **RLS/grants/policies:** None | exact policy/function and permission behavior
- **RPC/functions/triggers:** None | signatures and behavior
- **Migration required:** No | Yes — describe forward-only migration
- **Backfill/data compatibility:** None | details
- **Tenant isolation and authorization:** Explain how school scope and permissions are enforced.
- **Rollback/recovery:** Explain safe recovery; never rewrite an applied migration.

Do not invent database objects. Verify current migrations/schema before finalizing this section.

## 6. API and integration impact

- **Frontend API/service/hooks:** None | exact functions and contracts
- **Supabase queries/RPC:** None | names, inputs, outputs, error behavior
- **Edge Functions/external providers:** None | details
- **Types/validation:** None | TypeScript and Zod changes
- **Realtime/storage/email/SMS:** None | details
- **Backward compatibility:** Explain impact on existing callers and deployed clients.

## 7. UI and accessibility impact

- **Routes/components:** None | exact paths
- **States:** loading, empty, error, success
- **Responsive behavior:**
- **Keyboard/screen-reader behavior:**
- **Design-system components reused:**

## 8. Security and privacy review

- Authentication and authorization:
- RLS and tenant boundary:
- Input validation and abuse cases:
- Sensitive data exposure:
- Audit/logging requirements:

## 9. Implementation sequence

1.
2.
3.

Keep changes targeted and ordered so database contracts are ready before dependent UI code.

## 10. Verification plan

- [ ] Typecheck: `bun run typecheck`
- [ ] Lint: `bun run lint`
- [ ] Production build: `bun run build`
- [ ] Unit/integration tests:
- [ ] RLS/tenant-isolation tests (if data access changes):
- [ ] Manual UX verification:
- [ ] Migration applied to intended Supabase project (if applicable):

Record actual command results. Mark anything not run as **Not run**.

## 11. Risks, decisions, and open questions

| Item | Decision / risk | Owner | Status |
|---|---|---|---|
| TBD | TBD | TBD | Open |

## 12. Delivery record

- **Implemented commit:** TBD
- **Files changed:** TBD
- **Migration(s):** TBD
- **Supabase deployment/application:** Not run
- **CI run:** TBD
- **Acceptance criteria:** Not verified
- **Production deployment:** Not verified
- **Notes:**

---

## Plan change log

| Date | Change | Reason |
|---|---|---|
| YYYY-MM-DD | Initial planning standard | Establish one repository source of truth |
