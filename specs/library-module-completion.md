# Library Module Completion

- **Status:** Implemented and merged
- **Owner:** EduNex maintainers
- **Created:** 2026-12-28
- **Related issue/PR:** [PR #324](https://github.com/17reaz/EduNext/pull/324)
- **Target branch:** `main`
- **Working branch:** `feat/complete-library-module`

## 1. Problem and outcome

The Library navigation currently has a generic catalogue/loan mapping and generic workspace pages. The existing `library.books`, `library.book_copies`, and `library.loans` tables provide a starting point, but do not yet provide a complete operational library experience. NCTB is a separate public PDF browser and must remain intact.

## 2. Scope

### In scope
- Catalogue: create, edit, search, filter and archive books; manage physical copies/accession numbers; ISBN uniqueness and duplicate validation.
- Browse books: searchable availability view with copy counts and categories.
- Circulation: issue to a verified student, due-date validation, return processing, renewal and loan history.
- Patrons: school-scoped student borrower directory and current borrowing summary; do not create a duplicate student identity table.
- Overdue: derived from active loans and due dates, with overdue duration and fine estimate only if configured; no automatic monetary posting.
- Reports: inventory, circulation, overdue, popular titles and CSV export from persisted data.
- Settings: persisted loan period, maximum active loans, renewal limit and optional daily fine rate/grace days; safe defaults and validation.
- Keep NCTB public textbook page/storage bucket unchanged.
- Add explicit permission keys and trusted database RPCs for atomic issue/return/renewal where required.
- Update module development progress only after implementation and verification.

### Out of scope
- Production migration deployment without separate explicit approval.
- Payment collection/accounting integration for library fines.
- External barcode scanner hardware or SMS/email provider setup.
- Enabling the global dynamic RBAC rollout.

## 3. User flows

1. Authorized librarian opens Library and sees persisted catalogue and circulation summaries.
2. Librarian creates a title and one or more uniquely numbered copies.
3. Librarian searches a student by readable student code/name and issues an available copy with a due date.
4. Return and renewal operations validate current loan state and update copy/loan state atomically.
5. Overdue and reports derive from persisted catalogue/circulation records.
6. School settings persist and affect new issue/renewal validation.

## 4. Acceptance criteria

- [ ] AC-1: All Library navigation pages (Browse Books, NCTB, Circulation, Catalogue, Patrons, Overdue, Reports, Settings) render dedicated, functional workflows.
- [ ] AC-2: Catalogue supports validated book and copy CRUD without displaying UUIDs.
- [ ] AC-3: Issue/return/renewal enforce availability, active-loan state, school scope, configured limits and atomic consistency.
- [ ] AC-4: Patrons are linked to existing school students; no duplicate student records are created.
- [ ] AC-5: Overdue and reports are calculated from persisted data and support useful filters/export.
- [ ] AC-6: Settings are validated, persisted and applied to relevant workflows.
- [ ] AC-7: NCTB public PDF browse/download behavior remains unchanged.
- [ ] AC-8: All school-owned queries and RPCs enforce authenticated school membership and granular permission checks; cross-school access is denied.
- [ ] AC-9: Loading, empty, error, success, confirmation and responsive states are implemented.
- [ ] AC-10: Typecheck, lint, tests and production build pass, or exact limitations are documented.

## 5. Database impact

Existing schema discovered in `20261221150855_module_domain_tables_and_tenant_rls.sql`:
- `library.books`: id, school_id, isbn, title, author, publisher, category, created_at.
- `library.book_copies`: id, school_id, book_id, accession_no, status.
- `library.loans`: id, school_id, book_copy_id, student_id, issued_at, due_at, returned_at, status.
- Existing baseline tenant-member `FOR ALL` RLS policy is broad. The feature migration must replace it with explicit permission-aware policies and trusted RPC checks; do not widen it.
- Existing `operations.module_workspace_records` generic pages for browse-books/patrons/overdue/reports must no longer be used as fake domain persistence for Library. Keep workspace schema untouched for other modules.

Proposed forward-only migration (exact names/types verified during implementation):
- Add needed book/copy metadata and loan renewal/fine snapshot fields only when required.
- Add school-scoped unique constraints/indexes for ISBN where non-null and copy accession identifiers.
- Add school-scoped library settings storage, or reuse existing `operations.module_workspace_settings` only if its permission/RLS contract supports the complete settings use case safely.
- Add `library.issue_book`, `library.return_book`, and `library.renew_loan` RPCs (or equivalent schema-qualified functions) with authenticated actor, school membership, permission, student/copy relationship, availability, due-date, renewal and loan-limit checks. Lock the copy row to prevent double issue; update loan and copy in one transaction.
- Add permission keys for catalogue, circulation, patrons, overdue, reports and settings; do not activate global RBAC navigation filtering.
- Replace broad library table policy with least-privilege policies compatible with RPC-only circulation state transitions.
- Keep migration forward-only and report application as not run unless actually applied.

## 6. API and UI impact

- Feature-first files under `src/features/library/{api,hooks,components,pages,schemas,types}`.
- Add a dedicated `LibraryPage` dispatcher for all Library slugs except NCTB, which remains the existing `NctbPage`.
- Wire dashboard routing to the dispatcher and preserve the shared shell.
- Use explicit select lists, school_id filters and typed Zod validation.
- Display student names/codes, titles and accession numbers; never render raw UUIDs.

## 7. Security

- Use the existing authenticated school context and RLS; never trust arbitrary client school IDs.
- All RPCs check `auth.uid()`, membership and the exact permission.
- No service-role key in browser code.
- Cross-school composite foreign keys and constraints must be maintained.
- Do not allow client direct updates to circulation state if RPCs own the state machine.

## 8. Implementation sequence

1. Add this approved feature plan and inspect current schema, permissions, student lookup contracts and dashboard route.
2. Implement forward-only migration and focused database tests.
3. Implement typed API/hooks and domain validation.
4. Implement catalogue/copies and browse workflows.
5. Implement circulation, patron directory and overdue workflows.
6. Implement reports/settings and CSV export.
7. Wire all Library routes while preserving NCTB.
8. Update Development page and run verification.
9. Open PR to main, inspect checks, merge only when safe.

## 9. Verification

- [ ] `bun run typecheck`
- [ ] `bun run lint`
- [ ] `bun run test`
- [ ] `bun run build`
- [ ] SQL/RLS tests for cross-school denial, permission denial, duplicate issue race, return and renewal.
- [ ] Manual UX verification of every Library page and NCTB regression.
- [ ] Supabase migration application: Not run unless separately authorized.

## 10. Delivery record

- **Implemented commit:** `fc9027b2f721d0ed9d1094643df766e74166dfbe`
- **PR:** #324 — merged to `main` on 2026-12-28
- **Migration:** TBD
- **CI:** Pull-request CI passed — TypeScript production build, Vitest (7 tests), and ESLint
- **Supabase deployment/application:** Not run; migrations are committed and require application to the target Supabase project
- **Production deployment:** Vercel deployment blocked by provider build-rate limit (retry in 24 hours); production rollout not verified
