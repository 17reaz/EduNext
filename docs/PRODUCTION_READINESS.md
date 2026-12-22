# EduNex Production Readiness

This runbook is the production checklist for the existing React + Supabase + Vercel architecture. It deliberately separates verified facts from actions that still require an operator or a staging environment.

## Current verified baseline (22 Dec 2026)

- Supabase project: `yabxfipentvmsrdjqbfg`; PostgreSQL 17.
- Edge Functions present: `send-email`, `send-sms`, `invite-school-member`; JWT verification is enabled for each.
- The database catalog audit found Row Level Security enabled on every application table inspected across the application schemas. This is a structural check only; it does not prove that each policy enforces the correct tenant boundary.
- Three tables intentionally have RLS enabled with no direct policies: `identity.permissions`, `identity.role_permissions`, and `platform.platform_admins`. Access should remain through explicitly authorized trusted functions.
- Supabase Security Advisor currently reports 15 SECURITY DEFINER functions executable by authenticated users and leaked-password protection disabled. Each function needs an authorization/body review; do not revoke execution blindly because the application uses RPC endpoints.
- Performance Advisor reports missing foreign-key indexes, overlapping permissive SELECT policies and a duplicate index. Review each finding against actual query patterns before changing production indexes or policies.
- GitHub CI currently fails at ESLint (15 errors, 2 warnings in existing modules). TypeScript/build step passes. Vercel has previously returned a deployment rate-limit status; verify the current deployment independently.
- The Resend Edge Function requires the operator-managed `RESEND_API_KEY` and `EMAIL_FROM` secrets before live sending.

## Release gates

A release is not production-ready until all applicable gates below are green.

### 1. Security and tenant isolation

- [ ] Keep service-role/secret keys out of browser bundles, Git history, logs and screenshots.
- [ ] Enable leaked-password protection in Supabase Auth settings.
- [ ] Review every exposed SECURITY DEFINER function: caller authorization, fixed `search_path`, input validation, and minimum EXECUTE grants.
- [ ] Verify each school-owned table has RLS and policies scope rows to the caller's active school membership.
- [ ] Verify UPDATE policies have both `USING` and `WITH CHECK`; test INSERT, SELECT, UPDATE and DELETE independently.
- [ ] Verify storage bucket policies and signed URL expiry for private student/staff documents.
- [ ] Keep the public school directory limited to published, explicitly public fields.
- [ ] Run the structural RLS guardrail test with `supabase test db`.
- [ ] Run two-account cross-tenant tests in a staging project (see below). Never run destructive probes against production.

### 2. Cross-tenant RLS test protocol (staging only)

Create two disposable schools (A and B) and one ordinary member account for each. Seed one harmless test student, staff record, fee invoice and exam record in each tenant. Authenticate as A and verify:

1. SELECT for B's rows returns no rows.
2. UPDATE/DELETE targeting B's known row IDs affects zero rows.
3. INSERT using B's `school_id` is rejected.
4. Reassigning an A row to B's `school_id` is rejected by UPDATE `WITH CHECK`.
5. Calling every school-scoped RPC with B's school ID is rejected.
6. Attempting to read B's private Storage object fails; an expired signed URL fails.
7. Repeat with account B against A, then repeat with unauthenticated/anonymous access.

Capture SQL/API responses and account roles as evidence. A successful UI hiding test is not an RLS test. Remove only the disposable staging fixtures after evidence is saved.

### 3. Backup and recovery

- [ ] Confirm the Supabase plan and the actual backup retention visible in Database → Backups.
- [ ] Confirm whether PITR is enabled and record the recovery point objective.
- [ ] Export logical schema, roles and data to encrypted off-site storage on a scheduled basis.
- [ ] Back up Storage objects separately; database backups contain Storage metadata, not the actual uploaded files.
- [ ] Keep migration files and deployment metadata in Git.
- [ ] Restore a recent backup into a separate staging project, then verify row counts, auth users, RLS, RPCs, Edge Functions, Storage objects and application login.
- [ ] Record restore duration and data-loss window. Do not test restore against the live project.

Supabase documentation: https://supabase.com/docs/guides/platform/backups and https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore

### 4. Monitoring and incident response

- [ ] Review Supabase Logs Explorer for Postgres, Auth, API and Edge Function errors.
- [ ] Alert on elevated 5xx/error rates, repeated auth failures, database resource exhaustion and failed Edge Function invocations.
- [ ] Monitor Resend delivery, bounce and complaint events; suppress invalid recipients and honor unsubscribe/consent requirements.
- [ ] Monitor Vercel deployment state, build logs, runtime logs and domain health.
- [ ] Define an incident owner, escalation path, communication template and evidence-retention procedure.
- [ ] Never log passwords, access tokens, service-role keys, full payment credentials or unnecessary student personal data.

### 5. Deployment and rollback

- [ ] GitHub Actions must pass typecheck, lint, production build, dependency/security scan and database guardrail tests.
- [ ] Apply reviewed migrations before deploying code that depends on them.
- [ ] Verify required environment variables in Vercel and Supabase without printing their values.
- [ ] Deploy to Preview first; smoke-test login, school switching, student/staff reads, fee workflows, exam results and email logs.
- [ ] Promote only the reviewed commit to Production.
- [ ] Keep the previous known-good deployment available for rollback. A Vercel rollback does not roll back database migrations; database rollback requires a separately reviewed forward-fix or restore plan.
- [ ] After release, verify the production domain, auth redirect URLs, Edge Functions and a controlled test email.

## Known gaps — do not mark complete yet

- Full RLS behavioral tests across two real tenant identities have not yet been executed.
- Security Definer RPCs need a function-by-function authorization review.
- Leaked-password protection is currently disabled.
- Backup retention, off-site export and restore drill have not been verified.
- No external error-monitoring provider has been connected.
- Existing GitHub lint failures block a green CI release gate.
- Vercel deployment rate limiting has to be cleared/checked before confirming production deployment.

## Operator evidence log

For each release, record: commit SHA, migration versions, CI run URL, Vercel deployment URL/state, Supabase advisor output, staging RLS test evidence, backup timestamp, restore drill result, and operator/date. Do not put secrets or student personal data in this log.
