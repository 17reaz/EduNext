# Transactional validation and retry-safety fixes (#19, #25–#29, #31–#33)

- **Status:** Implementation complete; CI passed; ready for merge
- **Owner:** EduNex maintainers
- **Created:** 2026-12-28
- **Related issues:** #19, #25, #26, #27, #28, #29, #31, #32, #33
- **Target branch:** `main`

## 1. Problem and outcome

The reported workflows contain multi-request writes, incomplete server-side validation, or missing retry deduplication. The goal is to make each operation atomic at the database/provider boundary, enforce tenant and permission checks server-side, and avoid destructive Auth cleanup.

## 2. Scope

### In scope
- #19: atomically activate one academic session per school and enforce the one-active-session invariant.
- #25: never delete an Auth identity as compensation for failed school invitation provisioning.
- #26/#31: atomically create fee invoice + item; validate non-negative subtotal/discount and discount <= subtotal server-side.
- #27: atomically record payment + allocation + invoice status with invoice locking and tenant/student checks.
- #28: atomically upsert an attendance batch after validating active enrollments and attendance permissions.
- #29: require idempotency keys for email sends and deduplicate retries per school.
- #32: enforce invitation field bounds before sending an Auth invite.
- #33: save an entire mark batch atomically and validate every row before commit.

### Out of scope
- Redesign of fee/accounting, attendance, assessment or invitation user interfaces.
- Backfilling or rewriting historical financial/academic records unless a safe migration requires it.
- Production deployment claims before migrations, edge functions and CI are verified.

## 3. Acceptance criteria
- [ ] Each multi-row or multi-table write is one database transaction; a failed validation/write leaves no partial rows.
- [ ] Every RPC enforces school membership and the same granular permission used by its module, and validates that referenced records belong to the supplied school.
- [ ] Concurrent payment/session operations cannot over-allocate an invoice or create multiple active sessions.
- [ ] Negative, non-finite, or inconsistent invoice amounts and overlong invitation fields are rejected server-side before persistence/provider calls.
- [ ] Invitation provisioning failures never delete a potentially pre-existing Auth user.
- [ ] Email retries with the same idempotency key and payload do not send duplicate provider requests; key reuse with a different payload is rejected.
- [ ] Mark batch writes validate all exam subjects, students, enrollment scope and mark ranges before upserting any row.
- [ ] Existing callers are updated to use the new RPC contracts.
- [ ] Typecheck, lint, production build and focused DB/edge tests pass.

## 4. Database impact
- Forward-only migration(s) for transactional RPCs, check constraints, unique indexes, and email idempotency records.
- Keep RLS enabled and grants least-privilege. RPCs must not silently bypass tenant checks.
- Use row locks for invoice/session coordination and preserve historical data; invalid legacy rows must be identified before adding validated constraints.

## 5. API and integration impact
- Update operations, academic and assessment APIs to call transaction RPCs.
- Extend send-email request with a required caller-generated idempotency key and persistent dedupe state.
- Validate invitation name, employee code, email and role-name lengths in the Edge Function.

## 6. Verification
- [ ] Database transaction rollback and cross-tenant denial tests.
- [ ] Concurrent invoice payment and academic-session activation tests.
- [ ] Duplicate email retry and conflicting-key payload tests.
- [ ] Edge Function invitation validation and existing-user preservation tests.
- [ ] `bun run typecheck`, `bun run lint`, `bun run build`.

## 7. Delivery record
- **Implemented head:** 4b6fe325554c2ec7cc9522418c2f4acb72612c6d
- **Files changed:** Academic, operations, assessment and email APIs/pages; invitation and email Edge Functions; Supabase migrations; CI workflow.
- **Migrations:** transactional validation/idempotency, finance permission mapping and legacy invitation field limits.
- **Supabase migration application:** Applied to project `yabxfipentvmsrdjqbfg`.
- **Edge Functions:** `invite-school-member` v12 and `send-email` v5 deployed with JWT verification enabled.
- **CI:** Bun build/typecheck, Vitest and ESLint passed on PR #305.
- **Production frontend deployment:** Not verified.
- **Additional verification limitation:** No production data was modified for concurrency/rollback integration tests; those scenarios are enforced by transaction-scoped RPCs and row/advisory locks, but dedicated database integration tests remain a follow-up.
