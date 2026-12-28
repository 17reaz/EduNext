# Academic Module Completion

- **Status:** In progress
- **Owner:** EduNex
- **Created:** 2026-12-28
- **Related issue/PR:** Direct main-branch delivery
- **Target branch:** `main`

## 1. Problem and outcome
The Academic module has a core setup page and several operational workspaces, but operational forms lack dependable edit flows, dependent selectors, cross-record validation, useful reporting and actionable data checks. Complete the existing module without duplicating established school records.

## 2. Scope
### In scope
- Preserve and complete Academic core: sessions, classes, sections, subjects, class-subject mappings and student enrollments.
- Complete CRUD and validation for routines, teacher assignments, lesson plans, substitutions, syllabus units, curriculum frameworks/plans and book lists.
- Make section selectors dependent on selected class; validate class/section/subject/staff relationships and scheduling conflicts.
- Make reports and data checks reflect live school data.
- Preserve session migration's copy-only/idempotent behavior and existing assessment/admission/floor-operation integrations.

### Out of scope
- New duplicate class, section, subject, teacher or student master records.
- Changes to dynamic RBAC architecture or unrelated modules.
- Destructive student promotion or automatic class advancement.
- Production data seeding with invented academic records.

## 3. Constraints and dependencies
- Use existing `academics.*`, `people.*`, and `assessment.*` tables.
- Every query remains school-scoped and protected by existing RLS.
- Keep the current dashboard shell and shadcn/Tailwind conventions.
- Do not rewrite already-applied migrations.

## 4. Acceptance criteria
- [ ] Core academic setup remains functional and tenant-scoped.
- [ ] Operational workspaces support create, edit, delete, refresh, loading, empty, error and success states.
- [ ] Class-dependent section selection and relationship validation prevent invalid cross-class records.
- [ ] Timetable and teacher-assignment conflicts are detected before save.
- [ ] Reports and data checks use actual records rather than hardcoded success states.
- [ ] Existing session migration remains safe and idempotent.
- [ ] Typecheck, lint and production build pass; CI and live migration state are reported honestly.

## 5. Database impact
- No new tables or columns planned for this completion batch.
- Existing tenant RLS and composite school foreign keys remain authoritative.
- No applied migration is modified.

## 6. API and integration impact
- Reuse existing academic tables and the existing `migrate_student_enrollments` RPC.
- Keep existing feature-first API boundary; avoid duplicate master data.

## 7. UI and accessibility impact
- Keep existing Academic module routes and dashboard shell.
- Add clear edit/cancel and validation feedback to existing workspace flows.
- Keep compact responsive layouts and accessible action labels.

## 8. Security and privacy review
- All table queries filter by `school_id`; RLS remains enabled.
- No service-role key, client-side authorization shortcut or cross-tenant lookup is introduced.

## 9. Implementation sequence
1. Complete Academic workspace CRUD and validation.
2. Replace placeholder reporting and checks with live data.
3. Verify current Supabase tables and existing migrations; add no migration unless schema inspection proves it necessary.
4. Run available checks and record delivery evidence.

## 10. Verification plan
- [ ] Typecheck: `bun run typecheck`
- [ ] Lint: `bun run lint`
- [ ] Production build: `bun run build`
- [ ] Supabase tenant/RLS verification
- [ ] Manual UX verification
- [ ] CI verification

## 11. Risks and decisions
| Item | Decision / risk | Status |
|---|---|---|
| Existing school data | Preserve and reuse; no fabricated master records | Decided |
| Live build environment | GitHub connector cannot run Bun commands locally | Verification constraint |

## 12. Delivery record
- **Implemented commit:** Pending
- **Files changed:** Pending
- **Migrations:** None planned
- **Supabase deployment/application:** No schema change planned
- **CI run:** Pending
- **Production deployment:** Not verified
