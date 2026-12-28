# Exam Module Completion

- **Status:** Approved · In progress
- **Owner:** EduNex
- **Created:** 2026-12-28
- **Target branch:** `main`

## 1. Problem and outcome

The assessment foundation already supports exam setup, subject mapping, marks entry, grading, routines and result publication. However, nine Exam navigation entries are routed to one screen and report cards, tabulation, remarks, documents and operational checks are incomplete.

**Outcome:** make the remaining Exam destinations real, school-scoped workflows while preserving existing exam and marks behavior.

## 2. Scope

### In scope
- Preserve existing exam, subject, mark-entry, grading and routine workflows.
- Dedicated Junior Assessments, Remarks & Comments, Reports, Exam Documents, Data Checks and Settings destinations.
- Result tabulation, merit position, individual printable report cards and export.
- Persist student remarks and school exam-document metadata/links.
- School-scoped RLS and permission checks for new records.
- Update the Development progress audit with delivered and remaining work.

### Out of scope
- External SMS/email result delivery.
- Public student/parent result portal.
- Rewriting existing assessment tables or changing published-result lock semantics.
- Enabling or redesigning global RBAC.

## 3. User flows and behavior

1. Staff selects an exam and views class/session-scoped students and results.
2. Staff reviews junior exams separately using the same exam/mark engine.
3. Authorized staff saves one student remark per exam and manages exam document references.
4. Staff views tabulation, merit positions and printable student report cards after results are published.
5. Data checks identify missing marks, incomplete exam setup and schedule conflicts.
6. Settings retains school-configurable grading bands and exam routine/invigilation.

## 4. Acceptance criteria

- [ ] Existing exam setup and marks entry remain functional.
- [ ] Junior assessment destination filters junior exam records and links to exam setup.
- [ ] Remarks are persisted per school, exam and student.
- [ ] Exam document references are persisted and validated.
- [ ] Reports show subject totals, percentage, grade, pass/fail and merit position; report cards can be printed.
- [ ] Data checks show actionable, school-scoped validation results.
- [ ] Settings exposes existing grading and routine configuration.
- [ ] New tables enforce tenant RLS and existing Exam permission mapping.
- [ ] Development page reflects the actual delivered scope.
- [ ] Typecheck, lint, tests and build are run, or limitations are recorded.

## 5. Database impact

- **Existing schemas:** `assessment`, `academics`, `people`.
- **New tables:** `assessment.exam_remarks`, `assessment.exam_documents`.
- **RLS:** use `private.has_school_table_permission` with the existing Exam module permission mapping; do not weaken existing policies.
- **Migration:** forward-only migration; existing published exams and marks are untouched.
- **Tenant isolation:** every new row includes `school_id`, with composite school/exam/student foreign keys.

## 6. API and integration impact

- Reuse existing assessment API and Academic lookup functions.
- New page uses assessment schema queries for remarks and document metadata.
- Document references are validated HTTP(S) URLs; binary upload/storage workflow is not included in this slice.
- Keep the existing database generated-type layout; use the established custom-schema client pattern.

## 7. UI and accessibility impact

- Dedicated page content for the remaining Exam destinations inside the existing ERP shell.
- Reuse the current Exam configuration panel and existing design tokens.
- Provide loading, empty, error and success states; responsive tables; labeled forms and confirmation before deletion.

## 8. Security and privacy review

- Require authenticated school membership and existing Exam permissions through RLS.
- All reads and writes include the active school scope.
- Never expose internal UUIDs as user-facing identifiers.
- Published exam marks remain immutable.

## 9. Implementation sequence

1. Add this canonical plan.
2. Add the forward-only remarks/documents migration and verify database objects/RLS.
3. Implement dedicated page workflows and route them by navigation slug.
4. Update the Development progress audit.
5. Run CI/build checks and record actual delivery evidence.

## 10. Verification plan

- [x] Supabase migration applied; both new tables, composite foreign keys, RLS enablement and all eight CRUD policies verified; schedule-overlap and grade-band triggers also verified against the live EduNext project.
- [ ] `bun run typecheck`
- [ ] `bun run lint`
- [ ] `bun run test`
- [ ] `bun run build`
- [ ] Manual UX verification
- [ ] Production deployment verification

## 11. Risks and decisions

| Item | Decision | Status |
|---|---|---|
| Binary exam-file uploads | Use validated document URLs/metadata in this slice; no new storage bucket | Approved |
| Published mark correction | Preserve current immutable published-result behavior | Approved |

## 12. Delivery record

- **Implemented commit:** `e5e3373381abd293419cabaa6adf78b9e05dc1d6` (latest functional Exam workspace commit on `main`; subsequent plan update follows)
- **Files changed:** `src/features/assessment/pages/exam-operations-page.tsx`, `src/features/assessment/pages/assessment-page.tsx`, `src/features/assessment/pages/exam-configuration-panel.tsx`, `src/pages/dashboard-page.tsx`, `src/pages/development-page.tsx`, `supabase/migrations/20261228170000_assessment_operational_workflows.sql`, `supabase/migrations/20261228171000_assessment_configuration_integrity.sql`
- **Migration:** `20261228170000_assessment_operational_workflows.sql` and `20261228171000_assessment_configuration_integrity.sql` committed and applied successfully to Supabase project `yabxfipentvmsrdjqbfg`.
- **Supabase application:** Applied successfully; live schema confirms `exam_remarks` and `exam_documents` with RLS enabled and SELECT/INSERT/UPDATE/DELETE policies.
- **CI:** Not run/returned for the latest direct `main` commits. GitHub Actions run `52283512377` is pending with no jobs returned yet; the Vercel status check reports a build-rate-limit failure. Typecheck, lint, Vitest and production build remain unverified.
- **Manual UX verification:** Not run.\n- **Production deployment:** Not verified.
