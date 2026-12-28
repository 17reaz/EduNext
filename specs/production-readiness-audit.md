# EduNext Production Readiness Audit

- Audit date: 2026-12-28
- Target branch: `main`
- Current release status: **Blocked — not production-ready**
- Scope: GitHub CI, connected Supabase project, module/page inventory, security advisors and Vercel deployment evidence.

## Verified changes in this audit

### Supabase Library and security hardening

The following forward-only SQL changes were applied to the connected EduNext Supabase project:

- Library operational schema and permission-aware settings RLS.
- Borrower directory RPC and circulation/report access alignment.
- Atomic catalogue creation and student-row locking to prevent concurrent loan-cap bypass.
- Library borrower projection access for circulation, overdue and reporting roles.
- Enabled RLS on `library.settings`.
- Removed direct authenticated INSERT/UPDATE/DELETE privileges and permissive write policies on `library.loans`; issue/return/renew must use the guarded RPCs.
- Revoked anonymous/authenticated execution on internal trigger-only SECURITY DEFINER functions.
- Restricted HR payroll, leave initialization, request review and leave carry-forward RPCs to authenticated callers; each function performs its own auth and school permission checks.

### Live verification

Verified by SQL against the connected project:

- `library.settings` has RLS enabled.
- Authenticated clients cannot directly INSERT, UPDATE or DELETE `library.loans`.
- Anonymous clients cannot execute internal trigger functions.
- Anonymous clients cannot execute `hr_payroll_action`; authenticated execution remains enabled.
- All six Library migrations and the production security hardening migration are recorded in Supabase migration history.

Important: the Supabase migration tool generated migration-history versions at apply time. These versions do not match the repository migration filename timestamps. Reconcile migration history with the repository before using `supabase db push` or another automated migration deployment. Do not blindly replay these migrations.

## Current release blockers

1. **Dedicated domain implementation:** 19 workspace destinations remain prototype/generic records and settings, not complete domain workflows. Three additional destinations still need full domain lifecycle and operational acceptance beyond their typed table CRUD.
2. **Tenant isolation:** Run end-to-end tests with at least two independent school tenants and separate role memberships. Verify list, detail, create, update, delete, export, storage and RPC access.
3. **SECURITY DEFINER audit:** Supabase security advisor still reports 76 authenticated-callable SECURITY DEFINER functions. Review each function's in-body authentication, tenant scope, permission check and intended exposure. Five anonymous-callable public portal/alumni functions remain intentionally exposed and require abuse/rate-limit review.
4. **Auth configuration:** Supabase advisor recommends enabling leaked-password protection. Auth configuration could not be changed through the connected tools in this audit.
5. **Vercel release:** GitHub's Vercel status check reports deployment rate-limited for 24 hours. The connected Vercel account returned no project linked to `17reaz/EduNext`; production deployment and domain smoke tests are unverified.
6. **Browser acceptance:** Complete role-specific browser acceptance for each dedicated module and all remaining workspace destinations.
7. **Operations readiness:** Verify backup retention, off-site backups and a restore drill; configure external error monitoring and incident alerts.
8. **Release pipeline:** Reconcile Supabase migration history and restore a passing production deployment check before release.

## CI evidence

- Previous main commit `a201d1c3c258f23f413ba470474420732f573ad4`: GitHub CI passed TypeScript/build, Vitest and ESLint.
- Security hardening commit `4bbb5395e354dba2ba72dd5f7bde408687502384`: CI run `52297250223` was in progress at audit time; the Vercel status check reported a build-rate-limit failure.
- The Development page now displays a production-readiness gate and distinguishes code progress from release approval.

## Release decision

Do not mark EduNext production-ready until every blocker above has a recorded test/deployment/operations result. Passing TypeScript, unit tests and lint alone is not production acceptance.
